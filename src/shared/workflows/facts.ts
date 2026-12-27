/**
 * Der Abschluss eines Promptschritts durch geprüfte Fakten (workflows/73): statt der Bestätigung eine geschlossene
 * Menge von Bedingungen am Pull Request, alle zusammen (UND), mit einer Frist in Minuten ab dem Beginn des Schritts.
 * Minimap liest sie selbst von GitHub; der Text des Agenten zählt nie. Die Regeln für das Ende der Session und die
 * Frist stehen in `main/workflows/triggers/facts-wait.ts`.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { commitHash } from '../git/checkout-ids'
import { isRecord } from '../util/as-object'
import { labelName, REVIEW_VERDICTS } from '../pull-request-watch'
import { templateReferences } from './bindings'
import type { WorkflowDefinition } from './model'

/** Der Zweig eines neuen Pull Requests: fest oder mit Verweisen auf Werte des Laufs. */
const branchText = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(300),
  v.check((text) => templateReferences(text) !== undefined)
)
const FACTS = [
  v.strictObject({ kind: v.literal('checks-passed') }),
  v.strictObject({ kind: v.literal('draft'), draft: v.boolean() }),
  /**
   * `fresh`: Das Label zählt nur, wenn es seit dem Beginn des Schritts gesetzt wurde und der Pull Request noch auf dem
   * Commit steht, mit dem der Schritt begann (workflows/77). Ein altes Label von einem früheren Commit gilt so nicht.
   */
  v.strictObject({ kind: v.literal('label'), label: labelName, fresh: v.optional(v.literal(true)) }),
  v.strictObject({ kind: v.literal('review'), verdict: v.picklist(REVIEW_VERDICTS) }),
  v.strictObject({ kind: v.literal('opened'), branch: branchText, draft: v.optional(v.literal(true)) })
] as const
const factSchema = v.variant('kind', FACTS)
export type Fact = v.InferOutput<typeof factSchema>

/** Genau ein Verweis auf einen Wert des Laufs und sonst nichts, etwa `{{start.pr}}`. */
const singleReference = v.pipe(
  v.string(),
  v.trim(),
  v.regex(/^\{\{[^{}]*\}\}$/),
  v.check((text) => templateReferences(text)?.length === 1)
)

/** Länger als eine Woche wartet kein Schritt. */
export const FACT_MINUTES = 7 * 24 * 60

/** `pull` nennt den Pull Request für alle Bedingungen außer `opened`; nur mit ihnen steht er da. */
export const factsSchema = v.pipe(
  v.strictObject({
    kind: v.literal('facts'),
    pull: v.optional(singleReference),
    minutes: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(FACT_MINUTES)),
    conditions: v.pipe(v.array(factSchema), v.minLength(1), v.maxLength(10))
  }),
  v.check(({ pull, conditions }) => (pull !== undefined) === conditions.some(({ kind }) => kind !== 'opened'))
)
export type FactsCompletion = v.InferOutput<typeof factsSchema>

export function factsOf(completion: unknown): FactsCompletion | undefined {
  const parsed = v.safeParse(factsSchema, completion)
  return parsed.success ? parsed.output : undefined
}

/** Ob der Abschluss Bedingungen meint, auch unvollständige oder mit einer Bestätigung gemischte. */
export function meansFacts(completion: unknown): boolean {
  return isRecord(completion) || (Array.isArray(completion) && completion.some(isRecord))
}

/** Die Verweise der Bedingungen auf Werte des Laufs. */
export function factReferences({ pull, conditions }: FactsCompletion) {
  return {
    pull: templateReferences(pull ?? '')?.[0],
    branches: conditions.flatMap((fact) => (fact.kind === 'opened' ? (templateReferences(fact.branch) ?? []) : []))
  }
}

/** Die Branches, auf denen Schritte des Workflows neue Pull Requests öffnen, wie sie in den Bedingungen stehen. */
export function openedTemplates({ nodes }: Pick<WorkflowDefinition, 'nodes'>): string[] {
  return nodes.flatMap(({ settings }) =>
    (factsOf(settings?.['completion'])?.conditions ?? []).flatMap((fact) =>
      fact.kind === 'opened' ? [fact.branch] : []
    )
  )
}

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
/**
 * Die Frage eines Schritts, den Minimap selbst prüft, im Laufjournal: Damit prüft sie nach einem Neustart weiter, ohne
 * den Auftrag erneut zu senden. `since` und `due` sind der Beginn des Schritts und seine Frist in Millisekunden seit 1970,
 * `commit` der HEAD des Worktrees beim Senden, wenn eine Bedingung ihn braucht (`fresh`).
 */
const factsMarker = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    facts: v.literal(true),
    runId: v.pipe(v.string(), v.nonEmpty()),
    revision: count,
    invocationId: count,
    nodeId: v.pipe(v.string(), v.nonEmpty()),
    sessionId: sessionIdSchema,
    since: count,
    due: count,
    commit: v.optional(commitHash)
  })
)
export type FactsMarker = v.InferOutput<typeof factsMarker>

export function readFactsMarker(questionId: string | undefined): FactsMarker | undefined {
  const parsed = v.safeParse(factsMarker, questionId)
  return parsed.success ? parsed.output : undefined
}

/** Dieselbe Frage an einen Menschen (`readDecisionId`): Der Schritt braucht dich, mit seiner Session. */
export function humanQuestion({ runId, revision, invocationId, nodeId, sessionId }: FactsMarker): string {
  return JSON.stringify({ runId, revision, invocationId, nodeId, sessionId })
}
