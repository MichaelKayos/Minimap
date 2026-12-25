/**
 * Eine Operation der Agenten-API (agenten-zugriff/14, ADR 0034, `.scratch/agenten-zugriff/specs/agenten-api.md`):
 * Kennung `<bereich>.<verb>`, Anwendungsfall, Valibot-Ein- und -Ausgabe, geschlossene Gründe, Stufe, Wirkung und ob
 * sie die laufende App braucht. Werkzeug am MCP-Endpunkt und Befehl der CLI werden daraus abgeleitet, nicht von Hand
 * gepflegt. Rein: kein Node, kein Electron.
 *
 * - **Fassung:** `AGENT_API_VERSION` steht in jeder Antwort. Neue Operationen und neue optionale Felder erhöhen die
 *   Nebennummer; Entfernen und Umbenennen die Hauptnummer, mit ADR.
 * - **Gründe:** Jede Operation nennt ihre eigenen; dazu kommen immer die allgemeinen (`AGENT_API_REASONS`), die das
 *   Tor selbst gibt. Jeder Grund hat eine Klasse; Exitcode der CLI (`reasonClass`), Wörter und Überwachung folgen daraus.
 */
import type * as v from 'valibot'
import { ACCESS_REASONS, type GrantLevel } from './access'

/** Die Fassung der öffentlichen API (Hauptnummer.Nebennummer); unabhängig vom `build` der App. */
export const AGENT_API_VERSION = '1.6'

/** Was eine Operation bewirkt; daraus folgen die Annotationen des MCP-Werkzeugs. */
export type OperationEffect = 'read' | 'navigate' | 'write'

/**
 * Die Gründe, die das Tor für jede Operation geben kann, als geschlossene Menge:
 * - `unknown-operation`, `invalid-input`: keine solche Operation, oder die Eingabe passt nicht zum Schema.
 * - `no-caller`: Minimap erkennt den Aufrufer nicht (kein gültiges Token, Ticket 15).
 * - die Gründe des Zugriffs (`ACCESS_REASONS`, Ticket 07).
 * - `app-not-running`, `api-version-mismatch`: für die CLI und die lokale Tür (Ticket 16); `server-disabled`: Der
 *   Schalter `mcpServerMinimap` ist aus, auch für laufende Sessions (Ticket 14).
 * - `extension-off`: Die Kern-Erweiterung der Operation ist aus, global oder für die Umgebung des Aufrufers (Ticket 24).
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
  'extension-off',
  'api-version-mismatch',
  'reply-too-large',
  'operation-failed'
] as const
export type AgentApiReason = (typeof AGENT_API_REASONS)[number]

/** Die Klassen der Gründe mit dem Exitcode der CLI (Spec „Abbildung der Gründe“). */
export const REASON_EXIT_CODES = { input: 2, access: 3, absent: 4, app: 5, conflict: 6, other: 1 } as const
type ReasonClass = keyof typeof REASON_EXIT_CODES

/**
 * Die Klasse eines eigenen Grundes: `absent` (nicht da), `conflict` (der Stand hat sich seit dem Lesen geändert) oder
 * `other`. Eingabe, Zugriff und App sind Sache des Tors.
 */
type OwnReasonClass = Extract<ReasonClass, 'absent' | 'conflict' | 'other'>

const GENERAL_CLASSES: Readonly<Record<AgentApiReason, ReasonClass>> = {
  'unknown-operation': 'input',
  'invalid-input': 'input',
  'no-caller': 'access',
  ...(Object.fromEntries(ACCESS_REASONS.map((reason) => [reason, 'access'])) as Record<
    (typeof ACCESS_REASONS)[number],
    'access'
  >),
  'app-not-running': 'app',
  'server-disabled': 'app',
  'extension-off': 'app',
  'api-version-mismatch': 'app',
  'reply-too-large': 'other',
  'operation-failed': 'other'
}

/**
 * Gründe, die Operationen mehrerer Fächer brauchen, mit ihrer Klasse und ihrem Wort im Kern; eine Operation nimmt sie
 * von hier in ihre `reasons`. Die CLI ordnet sie auch dann ein, wenn erst eine neuere App sie gibt.
 */
export const COMMON_REASONS = { 'not-found': 'absent', 'revision-changed': 'conflict' } as const satisfies Record<
  string,
  OwnReasonClass
>

/** Die Klasse eines Grundes: allgemein, aus einer Operation des Katalogs, sonst `other` (etwa aus einer neueren App). */
export function reasonClass(catalog: OperationCatalog, reason: string): ReasonClass {
  const own = [...catalog.map(({ reasons }) => reasons), COMMON_REASONS]
  const tables: readonly Readonly<Record<string, ReasonClass>>[] = [GENERAL_CLASSES, ...own]
  return tables.find((table) => Object.hasOwn(table, reason))?.[reason] ?? 'other'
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
  /** `false`: Ein zweiter gleicher Aufruf wirkt noch einmal (`go.back`), anders als es die Wirkung sonst sagt. */
  readonly idempotent?: false
  /** Braucht sie die laufende App? Ohne (`false`) kann die CLI sie später allein beantworten. */
  readonly needsApp: boolean
  /** Ein Objekt: MCP verlangt für `inputSchema` den Typ `object`. */
  readonly input: Input
  readonly output: Output
  /** Ihre eigenen Gründe, je mit ihrer Klasse; die allgemeinen (`AGENT_API_REASONS`) kommen immer dazu. */
  readonly reasons: Readonly<Record<Reason, OwnReasonClass>>
  /** Für das Modell: was sie beantwortet, englisch wie die Beschreibungen der anderen Werkzeuge. */
  readonly description: string
  /**
   * Gibt sie ein Bild zurück (agenten-zugriff/09)? Dann geht es über MCP als Inhalt `image` hinaus, und die CLI
   * verlangt `--out <datei>|-`; eine Operation ohne Bild nimmt `--out` nicht an.
   */
  readonly image?: boolean
  /** Eine gültige Eingabe, die die Hilfe der CLI als Aufruf zeigt; ohne sie steht dort nur die Form der Felder. */
  readonly example?: v.InferInput<Input>
  /**
   * So lange darf sie höchstens auf etwas warten, etwa auf die Antwort eines Menschen (agenten-zugriff/30); ohne: sie
   * wartet nicht. Der Client der Tür wartet immer länger (`doorAnswerWithin`).
   */
  readonly longestWaitMs?: number
  /**
   * Ein eigenes JSON-Schema der Eingabe für `tools/list`, wenn das abgeleitete zu groß oder zu genau wäre
   * (agenten-zugriff/30), fest oder aus dem abgeleiteten gebildet. Geprüft wird immer mit `input`, und auch die Flags
   * der CLI kommen daher.
   */
  readonly publishedInput?: JsonObject | ((derived: JsonObject) => JsonObject)
  /**
   * `own-runs`: nur Läufe, die Minimap selbst führt (Token mit Lauf, agenten-zugriff/25). Andere erkannte Aufrufer
   * sehen sie nicht und bekommen `no-access`, ohne Anfrage an den Nutzer. Ohne Angabe darf jeder mit der Stufe.
   */
  readonly callers?: 'own-runs'
  /** Zu einer Ablehnung der Abschnitt der Dokumentation, der die Eingabe beschreibt (`detail.docs`). */
  docsFor?(input: unknown, refusal: { reason: string; path?: string }): string | undefined
}

/** Ein JSON-Schema als Objekt. */
type JsonObject = Readonly<Record<string, unknown>>

/** Der Werkzeugname einer Kennung am MCP-Server: `view.show` → `view_show`. */
export const toolNameOf = (id: string): string => id.replace('.', '_')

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
export type ReasonOf<Op extends AgentOperation> =
  // Je Operation einer Vereinigung einzeln; die Schlüssel der Vereinigung wären nur die gemeinsamen.
  (Op extends AgentOperation ? keyof Op['reasons'] & string : never) | AgentApiReason

/** Die Operation zu einer Kennung, oder `undefined`. */
export function findOperation<C extends OperationCatalog>(catalog: C, id: string): C[number] | undefined {
  return catalog.find((operation) => operation.id === id)
}
