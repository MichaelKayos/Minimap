/**
 * Ob die Bedingungen eines Schritts gelten (workflows/73), nur aus dem gelesenen Stand von GitHub. Ein Ergebnis der CI
 * und ein Review zählen allein am aktuellen Kopf-Commit, nach dem Merge am gemergten; ein ohne Merge geschlossener Pull
 * Request und einer aus einem Fork zählen nie. Ein Label mit `fresh` zählt nur, wenn es seit dem Beginn des Schritts und auf dessen Commit gesetzt wurde
 * (workflows/77). Der Text des Agenten kommt hier nicht vor.
 */
import * as v from 'valibot'
import { branchName } from '../../../shared/git/checkout-ids'
import { hasLabel, labeledTime } from '../../../shared/pr-labels'
import { pullRequestNumber } from '../../../shared/pull-request-watch'
import { fillReferences } from '../../../shared/workflows/bindings'
import type { EngineValues } from '../../../shared/workflows/engine'
import { openedTemplates, type Fact, type FactsCompletion, type FactsMarker } from '../../../shared/workflows/facts'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { WatchedPull } from '../../ports/pull-request-watch'

/** Die Bedingungen mit den Werten des Laufs: welcher Pull Request, welcher Zweig. */
interface FactTargets {
  pull: number | undefined
  conditions: Fact[]
}

/** `running`: Es fehlt nur noch das Ende der CI auf dem aktuellen Commit. */
type Standing = 'met' | 'running' | 'open'

function filled(text: string, values: EngineValues): string | undefined {
  const result = fillReferences(text, (name) =>
    Object.hasOwn(values, name) ? { value: String(values[name]) } : { reason: 'unknown' }
  )
  return 'text' in result ? result.text.trim() : undefined
}

const newBranch = v.pipe(v.string(), v.nonEmpty(), branchName)

/** Ohne gültige Nummer oder gültigen Zweig gibt es nichts zu prüfen: Der Auftrag geht dann gar nicht erst raus. */
export function factTargets({ pull, conditions }: FactsCompletion, values: EngineValues): FactTargets | undefined {
  const number = pull === undefined ? undefined : v.safeParse(pullRequestNumber, filled(pull, values))
  if (number && !number.success) return undefined
  const resolved: Fact[] = []
  for (const fact of conditions) {
    if (fact.kind !== 'opened') {
      resolved.push(fact)
      continue
    }
    const branch = v.safeParse(newBranch, filled(fact.branch, values))
    if (!branch.success) return undefined
    resolved.push({ ...fact, branch: branch.output })
  }
  return { pull: number && Number(number.output), conditions: resolved }
}

/**
 * Der Branch, auf dem ein Schritt des Workflows seinen neuen Pull Request öffnet (Bedingung `opened`), mit den Werten des
 * Laufs. Der erste zählt: Ein Lauf arbeitet in einem Worktree.
 */
export function openedBranch(definition: WorkflowDefinition, values: EngineValues): string | undefined {
  for (const branch of openedTemplates(definition)) {
    const name = v.safeParse(newBranch, filled(branch, values))
    if (name.success) return name.output
  }
  return undefined
}

function judgedAt({ reviews, commit }: WatchedPull) {
  return reviews.findLast((review) => review.verdict !== null && review.commit === commit)?.verdict
}

/** Der Beginn des Schritts und der Commit, auf dem der Pull Request da stand. */
type Start = Pick<FactsMarker, 'since' | 'commit'>

/** Ein Label von vor dem Schritt oder zu einem anderen Commit ist kein Ergebnis dieses Schritts. */
function labelled({ label, fresh }: Extract<Fact, { kind: 'label' }>, pull: WatchedPull, start: Start) {
  if (!hasLabel(pull.labels, label)) return false
  if (!fresh) return true
  return (labeledTime(pull.labeledAt, label) ?? -1) >= start.since && pull.commit === start.commit
}

/** Wie `fact` am Pull Request steht; `opened` prüft `standingOf` selbst. */
function holds(fact: Exclude<Fact, { kind: 'opened' }>, pull: WatchedPull, start: Start): Standing {
  switch (fact.kind) {
    case 'checks-passed':
      if (pull.checks === 'running') return 'running'
      return pull.checks === 'passed' ? 'met' : 'open'
    case 'draft':
      return pull.draft === fact.draft ? 'met' : 'open'
    case 'label':
      return labelled(fact, pull, start) ? 'met' : 'open'
    case 'review':
      return judgedAt(pull) === fact.verdict ? 'met' : 'open'
  }
}

function isNew({ branch, draft }: Extract<Fact, { kind: 'opened' }>, pull: WatchedPull, since: number) {
  return pull.branch === branch && pull.createdAt >= since && (!draft || pull.draft)
}

/** Alle Bedingungen zusammen, seit dem Beginn des Schritts. */
export function standingOf({ pull, conditions }: FactTargets, pulls: readonly WatchedPull[], start: Start): Standing {
  // Nach dem Merge zählt, was an seinem Kopf galt; geschlossen ohne Merge ist kein Ergebnis.
  const own = pulls.filter((item) => (item.open || item.merged) && !item.fork)
  const target = own.find(({ number }) => number === pull)
  const standings = conditions.map((fact): Standing => {
    if (fact.kind === 'opened') return own.some((item) => isNew(fact, item, start.since)) ? 'met' : 'open'
    return target ? holds(fact, target, start) : 'open'
  })
  if (standings.includes('open')) return 'open'
  return standings.includes('running') ? 'running' : 'met'
}
