/**
 * „Vorhandene aufnehmen“ (workflows/86): Die Pull Requests, die beim Einschalten schon passen, kommen einmal in den Stapel,
 * als wäre ihr Ereignis gerade gekommen. Die Aktivierung merkt sich `existing`, bis GitHub gelesen ist; dann fällt es in
 * demselben Zug weg, in dem sie warten. Darum nimmt weder ein Neustart noch ein weiteres Lesen sie noch einmal auf.
 *
 * Danach gilt der Cursor bis zum neuesten Ereignis: Was dasselbe Lesen meldete, steckt schon im Stand.
 */
import { eventIdOf, type AbsolutePath } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { existingDetails } from '../../../shared/workflows/autopilots/existing'
import type { PullRequestFacts } from '../../ports/pull-request-facts'
import type { WatchedPull } from '../../ports/pull-request-watch'
import { currentReading } from './admission'
import { matchesEvent, type Update } from './events'
import type { TriggerSources } from './sources'
import type { Activation } from './storage'

/** Das Ereignis, das `pull` jetzt meldete, wenn eines zum Auslöser passt. */
function signalOf(row: Activation, pull: WatchedPull, source: TriggerSources, all: WorkflowRun[]) {
  const { trigger, environment, since = 0 } = row
  if (trigger.kind !== 'event') return undefined
  const { number, branch, base, commit } = pull
  return existingDetails(trigger, pull)
    .map((details): CoreEvent => ({
      name: trigger.event,
      // Je Einschalten und Pull Request immer dieselbe Kennung.
      id: eventIdOf('existing' + since, number),
      at: source.now(),
      payload: { environment, number: String(number), branch, base, commit, ...details }
    }))
    .find((event) => matchesEvent(source, environment, trigger, undefined, event, all))
}

/** Die Läufe, die der Autopilot seit dem Einschalten schon durch ein Ereignis begann. */
const begun = ({ id, since = 0 }: Activation, all: WorkflowRun[]) =>
  all.filter((run) => run.occurrence && run.definition.id === id && (run.checkpoints[0]?.at ?? 0) >= since)

/** `undefined`: nichts zu tun, oder der Stand auf GitHub ist noch nicht gelesen. */
export function existingPulls(
  row: Activation,
  environment: AbsolutePath,
  facts: PullRequestFacts | undefined,
  source: TriggerSources,
  all: WorkflowRun[]
): Update | undefined {
  const reading = row.existing && currentReading(facts, environment, source.now())
  if (!reading) return undefined
  const known = new Set<string | undefined>(
    [...(row.deferred ?? []), ...begun(row, all)].map(({ pull }) => pull?.number)
  )
  const signals = reading.pulls
    .filter(({ open, number }) => open && !known.has(String(number)))
    .sort((a, b) => a.number - b.number)
    .flatMap((pull) => signalOf(row, pull, source, all) ?? [])
  const cursor = source.latest?.()
  return {
    patch: { existing: undefined, ...(cursor && { cursor }) },
    events: signals.map((signal) => ({ key: signal.id, lineage: [], signal }))
  }
}
