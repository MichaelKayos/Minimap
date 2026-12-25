/**
 * Die geprüften Bedingungen eines Promptschritts im Editor (workflows/73): Er schreibt auch einen unfertigen Stand, die
 * Modellprüfung meldet ihn (`factsCompletion`). Dazu ihre kurzen Worte für „Fertig, wenn“.
 */
import * as v from 'valibot'
import type { workflowInspector } from '../../../shared/i18n/de/workflow-inspector'
import { REVIEW_VERDICTS } from '../../../shared/pull-request-watch'
import { factsOf, type Fact } from '../../../shared/workflows/facts'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { pullField } from '../../../shared/workflows/autopilots/list'
import type { fieldSources } from './forms'

type Texts = (typeof workflowInspector)['facts']
export const FACT_KINDS = ['checks-passed', 'draft', 'label', 'review', 'opened'] as const
export type FactKind = (typeof FACT_KINDS)[number]

const draft = v.looseObject({
  kind: v.literal('facts'),
  pull: v.optional(v.string()),
  minutes: v.optional(v.number()),
  conditions: v.array(
    v.looseObject({
      kind: v.picklist(FACT_KINDS),
      draft: v.optional(v.boolean()),
      label: v.optional(v.string()),
      verdict: v.optional(v.string()),
      branch: v.optional(v.string())
    })
  )
})
type FactsDraft = v.InferOutput<typeof draft>
export type FactDraft = FactsDraft['conditions'][number]

export function readFacts(completion: unknown): FactsDraft | undefined {
  const parsed = v.safeParse(draft, completion)
  return parsed.success ? parsed.output : undefined
}

const FIRST: Record<FactKind, FactDraft> = {
  'checks-passed': { kind: 'checks-passed' },
  draft: { kind: 'draft', draft: false },
  label: { kind: 'label', label: '' },
  review: { kind: 'review', verdict: 'approved' },
  opened: { kind: 'opened', branch: '' }
}
export const newFact = (kind: FactKind): FactDraft => ({ ...FIRST[kind] })

/** Das Feld für den Wert einer Bedingung: eine Auswahl mit `options`, sonst Text; „CI grün“ hat keins. */
interface FactField {
  readonly caption: string
  readonly value: string
  readonly options?: readonly { readonly value: string; readonly label: string }[]
}

export function factField({ kind, ...fact }: FactDraft, texts: Texts): FactField | undefined {
  switch (kind) {
    case 'draft': {
      const options = (['draft', 'ready'] as const).map((value) => ({ value, label: texts.states[value] }))
      return { caption: texts.state, value: fact.draft ? 'draft' : 'ready', options }
    }
    case 'review': {
      const options = REVIEW_VERDICTS.map((value) => ({ value, label: texts.verdicts[value] }))
      return { caption: texts.verdict, value: fact.verdict ?? '', options }
    }
    case 'label':
      return { caption: texts.label, value: fact.label ?? '' }
    case 'opened':
      return { caption: texts.branch, value: fact.branch ?? '' }
    case 'checks-passed':
      return undefined
  }
}

/** Setzt den Wert der Bedingung; was sie sonst noch verlangt (`fresh`, `draft` an `opened`), bleibt. */
export function writeFact(fact: FactDraft, value: string): FactDraft {
  switch (fact.kind) {
    case 'draft':
      return { ...fact, draft: value === 'draft' }
    case 'review':
      return { ...fact, verdict: value }
    case 'label':
      return { ...fact, label: value }
    case 'opened':
      return { ...fact, branch: value }
    case 'checks-passed':
      return fact
  }
}

/** Die Werte des Laufs, die eine Nummer eines Pull Requests sein können. */
export const pullSources = (sources: ReturnType<typeof fieldSources>): string[] =>
  sources.filter(({ type }) => type === 'string' || type === 'number').map(({ key }) => '{{' + key + '}}')

/** Ohne Pull Request steht keiner da: Einen neuen erkennt Minimap am Branch. */
export const needsPull = ({ conditions }: Pick<FactsDraft, 'conditions'>): boolean =>
  conditions.some(({ kind }) => kind !== 'opened')

export function withConditions(facts: FactsDraft, conditions: FactDraft[], pull: string | undefined): FactsDraft {
  const { pull: current, ...rest } = facts
  const next = current ?? pull
  return { ...rest, conditions, ...(needsPull({ conditions }) && next ? { pull: next } : {}) }
}

/** Mit der Nummer, die der Auslöser aus dem Ereignis füllt, wenn es eine gibt. */
export function newFacts(doc: WorkflowDefinition): FactsDraft {
  const field = pullField(doc)
  return withConditions(
    { kind: 'facts', minutes: 240, conditions: [] },
    [newFact('checks-passed')],
    field && '{{start.' + field + '}}'
  )
}

function factWord(fact: Fact, { words, verdicts, states }: Texts): string {
  switch (fact.kind) {
    case 'checks-passed':
      return words.checks
    case 'draft':
      return states[fact.draft ? 'draft' : 'ready']
    case 'label':
      return words.label(fact.label, !!fact.fresh)
    case 'review':
      return words.review(verdicts[fact.verdict])
    case 'opened':
      // Ein Wert des Laufs steht erst beim Start fest.
      return words.opened(fact.branch.replaceAll(/\{\{[^{}]*\}\}/g, '…'), !!fact.draft)
  }
}

/** „Fertig, wenn“ eines Workflows: seine Bedingungen in Worten, gleiche nur einmal. */
export function factWords(doc: WorkflowDefinition | undefined, texts: Texts): string[] {
  const facts = doc?.nodes.flatMap(({ settings }) => factsOf(settings?.['completion'])?.conditions ?? []) ?? []
  return [...new Set(facts.map((fact) => factWord(fact, texts)))]
}
