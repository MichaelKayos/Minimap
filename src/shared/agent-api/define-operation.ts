/**
 * Eine Operation der Agenten-API (agenten-zugriff/14, ADR 0034, `.scratch/agenten-zugriff/specs/agenten-api.md`):
 * Kennung `<bereich>.<verb>`, Anwendungsfall, Valibot-Ein- und -Ausgabe, geschlossene Gründe, Stufe, Wirkung und ob
 * sie die laufende App braucht. Werkzeug am MCP-Endpunkt und Befehl der CLI werden daraus abgeleitet, nicht von Hand
 * gepflegt. Rein: kein Node, kein Electron.
 *
 * - **Fassung:** `AGENT_API_VERSION` steht in jeder Antwort. Neue Operationen und neue optionale Felder erhöhen die
 *   Nebennummer; Entfernen und Umbenennen die Hauptnummer, mit ADR.
 * - **Gründe:** Jede Operation nennt ihre eigenen; dazu kommen immer die allgemeinen (`AGENT_API_REASONS`), die das
 *   Tor selbst gibt. CLI und MCP bilden sie über die Klasse ab (`reasonClass`, Exitcode der CLI).
 */
import type * as v from 'valibot'
import { ACCESS_REASONS, type GrantLevel } from './access'

/** Die Fassung der öffentlichen API (Hauptnummer.Nebennummer); unabhängig vom `build` der App. */
export const AGENT_API_VERSION = '1.1'

/** Was eine Operation bewirkt; daraus folgen die Annotationen des MCP-Werkzeugs. */
export type OperationEffect = 'read' | 'navigate' | 'write'

/**
 * Die Gründe, die das Tor für jede Operation geben kann, als geschlossene Menge:
 * - `unknown-operation`, `invalid-input`: keine solche Operation, oder die Eingabe passt nicht zum Schema.
 * - `no-caller`: Minimap erkennt den Aufrufer nicht (kein gültiges Token, Ticket 15).
 * - die Gründe des Zugriffs (`ACCESS_REASONS`, Ticket 07).
 * - `app-not-running`, `api-version-mismatch`: für die CLI und die lokale Tür (Ticket 16); `server-disabled`: Der
 *   Schalter `mcpServerMinimap` ist aus, auch für laufende Sessions (Ticket 14).
 * - `reply-too-large`: Die Antwort wäre größer als `MCP_REPLY_MAX_BYTES`.
 * - `operation-failed`: Der Handler warf, oder sein Wert passt nicht zum Ausgabeschema.
 */
export const AGENT_API_REASONS = [
  'unknown-operation',
  'invalid-input',
  'no-caller',
  ...ACCESS_REASONS,
  'app-not-running',
  'server-disabled',
  'api-version-mismatch',
  'reply-too-large',
  'operation-failed'
] as const
export type AgentApiReason = (typeof AGENT_API_REASONS)[number]

/** Gründe des Fachs, die für „nicht da“ stehen (Spec „Abbildung der Gründe“). */
const ABSENT_REASONS: readonly string[] = ['no-window', 'window-hidden', 'not-found']
const INPUT_REASONS: readonly string[] = ['unknown-operation', 'invalid-input']
const ACCESS_CLASS: readonly string[] = ['no-caller', ...ACCESS_REASONS]
const APP_REASONS: readonly string[] = ['app-not-running', 'server-disabled', 'api-version-mismatch']
/** Gründe des Fachs für einen Konflikt: Der Stand hat sich seit dem Lesen geändert (etwa Entwürfe von `workflows.*`). */
const CONFLICT_REASONS: readonly string[] = ['revision-changed']

/** Die Klassen der Gründe mit dem Exitcode der CLI (Spec „Abbildung der Gründe“). */
export const REASON_EXIT_CODES = { input: 2, access: 3, absent: 4, app: 5, conflict: 6, other: 1 } as const
type ReasonClass = keyof typeof REASON_EXIT_CODES

export function reasonClass(reason: string): ReasonClass {
  if (INPUT_REASONS.includes(reason)) return 'input'
  if (ACCESS_CLASS.includes(reason)) return 'access'
  if (ABSENT_REASONS.includes(reason)) return 'absent'
  if (APP_REASONS.includes(reason)) return 'app'
  if (CONFLICT_REASONS.includes(reason)) return 'conflict'
  return 'other'
}

/** Kennung einer Operation: Bereich und Verb, durch einen Punkt getrennt. */
type OperationIdText = `${string}.${string}`

type AnySchema = v.GenericSchema

/** Eine Operation des Katalogs. */
export interface AgentOperation<
  Id extends OperationIdText = OperationIdText,
  Input extends AnySchema = AnySchema,
  Output extends AnySchema = AnySchema,
  Reason extends string = string
> {
  readonly id: Id
  /** Der Anwendungsfall, dem sie dient, etwa `see-what-the-human-sees`. */
  readonly useCase: string
  /** Die Stufe, die der Aufrufer braucht (Ansicht, Sehen, Steuern); „Aus“ verlangt keine Operation. */
  readonly access: GrantLevel
  readonly effect: OperationEffect
  /** Braucht sie die laufende App? Ohne (`false`) kann die CLI sie später allein beantworten. */
  readonly needsApp: boolean
  /** Ein Objekt: MCP verlangt für `inputSchema` den Typ `object`. */
  readonly input: Input
  readonly output: Output
  /** Ihre eigenen Gründe; die allgemeinen (`AGENT_API_REASONS`) kommen immer dazu. */
  readonly reasons: readonly Reason[]
  /** Für das Modell: was sie beantwortet, englisch wie die Beschreibungen der anderen Werkzeuge. */
  readonly description: string
  /**
   * Gibt sie ein Bild zurück (agenten-zugriff/09)? Dann geht es über MCP als Inhalt `image` hinaus, und die CLI
   * verlangt `--out <datei>|-`; eine Operation ohne Bild nimmt `--out` nicht an.
   */
  readonly image?: boolean
}

/**
 * Legt eine Operation an. Die Form der Kennung (`<bereich>.<verb>`, klein) prüft der Test über `AGENT_OPERATIONS`
 * (`tests/unit/shared/agent-api/define-operation.test.ts`), nicht das Laden.
 */
export function defineOperation<
  const Id extends OperationIdText,
  Input extends AnySchema,
  Output extends AnySchema,
  const Reason extends string
>(operation: AgentOperation<Id, Input, Output, Reason>): AgentOperation<Id, Input, Output, Reason> {
  return operation
}

/** Ein Katalog: eine Liste von Operationen mit verschiedenen Kennungen. */
export type OperationCatalog = readonly AgentOperation[]

/** Die Kennungen eines Katalogs. */
export type OperationIdOf<C extends OperationCatalog> = C[number]['id']

/** Die Operation eines Katalogs zu ihrer Kennung. */
export type OperationOf<C extends OperationCatalog, Id extends OperationIdOf<C>> = Extract<C[number], { id: Id }>

/** Der Grund, den eine Operation nennen kann: einer ihrer eigenen oder ein allgemeiner. */
export type ReasonOf<Op extends AgentOperation> = Op['reasons'][number] | AgentApiReason

/** Die Operation zu einer Kennung, oder `undefined`. */
export function findOperation<C extends OperationCatalog>(catalog: C, id: string): C[number] | undefined {
  return catalog.find((operation) => operation.id === id)
}
