/**
 * Eine Operation der Agenten-API (agenten-zugriff/14, ADR 0034, `.scratch/agenten-zugriff/specs/agenten-api.md`):
 * Kennung `<bereich>.<verb>`, Anwendungsfall, Valibot-Ein- und -Ausgabe, geschlossene Gründe, Stufe, Wirkung und ob
 * sie die laufende App braucht. Werkzeug am MCP-Endpunkt und Befehl der CLI werden daraus abgeleitet, nicht von Hand
 * gepflegt. Rein: kein Node, kein Electron.
 *
 * - **Art:** Ein **Aufruf** (`AgentCall`, ohne Angabe) antwortet einmal; ein **Strom** (`AgentStream`, `kind: 'stream'`,
 *   agenten-zugriff/38) schickt eine Momentaufnahme mit Folgenummer und danach Änderungen, bis ihn jemand beendet. Ein
 *   Strom ist kein Werkzeug über MCP.
 * - **Merkmale** (agenten-zugriff/40): nur der Mensch (`callers: 'human'`), MCP-Werkzeug (`mcpTool`), stabil
 *   (`stability`) und zerstörend (`destructive`). Ohne Angabe gilt nichts davon; `traitsOf` nennt alle vier mit Vorgabe.
 * - **Fassung:** `AGENT_API_VERSION` steht in jeder Antwort. Neue Operationen und neue optionale Felder erhöhen die
 *   Nebennummer; Entfernen und Umbenennen die Hauptnummer, mit ADR.
 * - **Gründe:** Jede Operation nennt ihre eigenen; dazu kommen immer die allgemeinen (`AGENT_API_REASONS`), die das
 *   Tor selbst gibt. Jeder Grund hat eine Klasse; Exitcode der CLI (`reasonClass`), Wörter und Überwachung folgen daraus.
 */
import type * as v from 'valibot'
import { CREDENTIAL_FILE } from '../credential-files'
import { ACCESS_REASONS, type GrantLevel } from './access'

/** Die Fassung der öffentlichen API (Hauptnummer.Nebennummer); unabhängig vom `build` der App. */
export const AGENT_API_VERSION = '1.26'

/** Was eine Operation bewirkt; daraus folgen die Annotationen des MCP-Werkzeugs. */
export type OperationEffect = 'read' | 'navigate' | 'write'

/**
 * Die Gründe, die das Tor für jede Operation geben kann, als geschlossene Menge:
 * - `unknown-operation`, `invalid-input`: keine solche Operation, oder die Eingabe passt nicht zum Schema.
 * - `no-caller`: Minimap erkennt den Aufrufer nicht (kein gültiges Token, Ticket 15).
 * - die Gründe des Zugriffs (`ACCESS_REASONS`, Ticket 07).
 * - `human-only`: Nur der Mensch löst die Operation aus (`callers: 'human'`); jeder andere Aufrufer bekommt ihn, gleich
 *   mit welcher Stufe, und es entsteht keine Anfrage (agenten-zugriff/44).
 * - `credential-file`: Die genannte Datei steht in der Liste „Dateien mit Zugangsdaten“ (agenten-zugriff/73). Jede
 *   Operation, die Inhalt einer Projektdatei herausgibt oder ändert, gibt ihn; ihren Namen dürfen sie nennen.
 * - `app-not-running`, `api-version-mismatch`: für die CLI und die lokale Tür (Ticket 16); `server-disabled`: Der
 *   Schalter `mcpServerMinimap` ist aus, auch für laufende Sessions (Ticket 14).
 * - `extension-off`: Die Kern-Erweiterung der Operation ist aus, global oder für die Umgebung des Aufrufers (Ticket 24).
 * - `environment-not-open`: Den Ordner aus dem Token gibt es nicht mehr, oder er lässt sich nicht öffnen; dann antworten
 *   nur die Operationen für das ganze Profil (`wholeProfile`, agenten-zugriff/47). Nur ein Kern ohne Fenster gibt ihn.
 * - `reply-too-large`: Die Antwort wäre größer als `MCP_REPLY_MAX_BYTES`.
 * - `too-many-streams`: Die Verbindung zur lokalen Tür hält schon so viele Ströme offen, wie sie darf (Ticket 38).
 * - `operation-failed`: Der Handler warf, oder sein Wert passt nicht zum Ausgabeschema.
 */
export const AGENT_API_REASONS = [
  'unknown-operation',
  'invalid-input',
  'no-caller',
  ...ACCESS_REASONS,
  'human-only',
  CREDENTIAL_FILE,
  'app-not-running',
  'server-disabled',
  'extension-off',
  'environment-not-open',
  'api-version-mismatch',
  'reply-too-large',
  'no-window',
  'rate-limited',
  'too-many-streams',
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
export type OwnReasonClass = Extract<ReasonClass, 'absent' | 'conflict' | 'other'>

const GENERAL_CLASSES: Readonly<Record<AgentApiReason, ReasonClass>> = {
  'unknown-operation': 'input',
  'invalid-input': 'input',
  'no-caller': 'access',
  ...(Object.fromEntries(ACCESS_REASONS.map((reason) => [reason, 'access'])) as Record<
    (typeof ACCESS_REASONS)[number],
    'access'
  >),
  'human-only': 'access',
  [CREDENTIAL_FILE]: 'access',
  'app-not-running': 'app',
  'server-disabled': 'app',
  'extension-off': 'app',
  'environment-not-open': 'absent',
  'api-version-mismatch': 'app',
  'reply-too-large': 'other',
  'no-window': 'absent',
  'rate-limited': 'other',
  'too-many-streams': 'other',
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

/** Der Satz zu `credential-file` für die Beschreibung einer Operation, die Dateiinhalt herausgibt (agenten-zugriff/73). */
export const CREDENTIAL_WORDS =
  'credential-file: this file is on the list of files with credentials that the human keeps, such as .env, a private ' +
  'key or a folder (also one that holds the whole project); you may know its name, not its content. The human finds ' +
  'the list in Minimap under Settings, General, Files with credentials. '

/** Kennung einer Operation: Bereich und Verb, durch einen Punkt getrennt. */
type OperationIdText = `${string}.${string}`

type AnySchema = v.GenericSchema

/**
 * Wer sie rufen darf; ohne Angabe jeder mit der Stufe. Mehrere Einschränkungen zugleich gehen nicht (E145).
 * - `own-runs`: nur Läufe, die Minimap selbst führt (Token mit Lauf, agenten-zugriff/25). Andere erkannte Aufrufer
 *   sehen sie nicht und bekommen `no-access`, ohne Anfrage an den Nutzer.
 * - `human`: nur der Mensch löst sie aus, am Fenster (`owner`). Andere sehen sie nicht und bekommen `human-only`, mit
 *   jeder Stufe und ohne Anfrage (agenten-zugriff/44).
 * - `device`: nur ein gekoppeltes Gerät am Gerätetor. Der Besitzer sieht die Operation im Katalog (agenten-zugriff/60).
 */
type CallerRule =
  | { readonly callers?: 'own-runs' | 'human' | 'device'; readonly directWindow?: never }
  | {
      readonly callers: 'human'
      /** Nur direkt aus dem Fenster. Jeder Weiterruf scheitert auch mit geerbtem `owner` vor dem Ziel (release/08). */
      readonly directWindow: true
    }

/** Was jede Operation des Katalogs angibt, ob Aufruf oder Strom. */
interface OperationBase<Id extends OperationIdText, Input extends AnySchema, Reason extends string> {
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
  /** Ihre eigenen Gründe, je mit ihrer Klasse; die allgemeinen (`AGENT_API_REASONS`) kommen immer dazu. */
  readonly reasons: Readonly<Record<Reason, OwnReasonClass>>
  /** Für das Modell: was sie beantwortet, englisch wie die Beschreibungen der anderen Werkzeuge. */
  readonly description: string
  /** Eine gültige Eingabe, die die Hilfe der CLI als Aufruf zeigt; ohne sie steht dort nur die Form der Felder. */
  readonly example?: v.InferInput<Input>
  /**
   * Ein eigenes JSON-Schema der Eingabe für `tools/list`, wenn das abgeleitete zu groß oder zu genau wäre
   * (agenten-zugriff/30), fest oder aus dem abgeleiteten gebildet. Geprüft wird immer mit `input`, und auch die Flags
   * der CLI kommen daher.
   */
  readonly publishedInput?: JsonObject | ((derived: JsonObject) => JsonObject)
  /**
   * `false`: Fehlt dem Aufrufer die Stufe, lehnt das Tor ab, ohne beim Nutzer anzufragen (E184). Nur für den Katalog
   * selbst: Sonst erführe der Nutzer nie, dass jemand Zugriff braucht.
   */
  readonly asksForAccess?: false
  /**
   * Gilt sie für das ganze Profil statt für einen Ordner (E80)? Dann antwortet sie auch, wenn die Umgebung des Aufrufers
   * nicht offen ist (sonst `environment-not-open`). Sie nennt nur, was die Ordner des Aufrufers betrifft, nie einen
   * fremden. Der Zugriff gilt wie bei jeder anderen.
   */
  readonly wholeProfile?: true
  /**
   * `stable`: Ihre Schemas und Gründe ändern sich nicht mehr ohne neue Hauptnummer. Ein Test vergleicht sie mit
   * `fixtures/agenten-zugriff/stable-operations.json`. Ohne Angabe ist sie experimentell.
   */
  readonly stability?: 'stable'
  /**
   * Löscht sie Daten endgültig (E186)? Nur dann zeigt ihr MCP-Werkzeug `destructiveHint`; Schreiben allein zerstört
   * nichts.
   */
  readonly destructive?: true
  /** Zu einer Ablehnung der Abschnitt der Dokumentation, der die Eingabe beschreibt (`detail.docs`). */
  docsFor?(input: unknown, refusal: { reason: string; path?: string }): string | undefined
}

/** Ein Aufruf: eine Eingabe, genau eine Antwort. */
export type AgentCall<
  Id extends OperationIdText = OperationIdText,
  Input extends AnySchema = AnySchema,
  Output extends AnySchema = AnySchema,
  Reason extends string = string
> = OperationBase<Id, Input, Reason> &
  CallerRule & {
    readonly kind?: 'call'
    readonly output: Output
    readonly snapshot?: never
    readonly change?: never
    /** Erscheint sie als eigenes MCP-Werkzeug? Tor, CLI und Hilfe kennen sie auch ohne das Merkmal. */
    readonly mcpTool?: true
    /** `false`: Ein zweiter gleicher Aufruf wirkt noch einmal (`go.back`), anders als es die Wirkung sonst sagt. */
    readonly idempotent?: false
    /**
     * Gibt sie ein Bild zurück (agenten-zugriff/09)? Dann geht es über MCP als Inhalt `image` hinaus, und die CLI
     * verlangt `--out <datei>|-`; eine Operation ohne Bild nimmt `--out` nicht an.
     */
    readonly image?: boolean
    /**
     * So lange darf sie höchstens auf etwas warten, etwa auf die Antwort eines Menschen (agenten-zugriff/30); ohne: sie
     * wartet nicht. Der Client der Tür wartet immer länger (`doorAnswerWithin`).
     */
    readonly longestWaitMs?: number
  }

/** Ein Strom (agenten-zugriff/38): zuerst der Stand, danach jede Änderung, je mit Folgenummer. */
export type AgentStream<
  Id extends OperationIdText = OperationIdText,
  Input extends AnySchema = AnySchema,
  Snapshot extends AnySchema = AnySchema,
  Change extends AnySchema = AnySchema,
  Reason extends string = string
> = OperationBase<Id, Input, Reason> &
  CallerRule & {
    readonly kind: 'stream'
    /** Der ganze Stand: das erste Element, und noch einmal, wenn der Aufrufer zu weit zurücklag. */
    readonly snapshot: Snapshot
    /** Eine Änderung seit dem Stand davor. */
    readonly change: Change
    readonly output?: never
    /** Ein Strom ist nie ein MCP-Werkzeug. */
    readonly mcpTool?: never
    readonly image?: never
    readonly longestWaitMs?: never
  }

/** Eine Operation des Katalogs: ein Aufruf oder ein Strom. */
export type AgentOperation = AgentCall | AgentStream

/** Antwortet die Operation einmal? Nur dann kann sie ein Werkzeug über MCP sein (`traitsOf`). */
export const isCall = <Op extends AgentOperation>(operation: Op): operation is Extract<Op, AgentCall> =>
  operation.kind !== 'stream'

/** Schickt die Operation einen Strom? */
export const isStream = (operation: AgentOperation): operation is AgentStream => operation.kind === 'stream'

/** Die vier Merkmale einer Operation, jedes mit Wert. */
interface OperationTraits {
  readonly humanOnly: boolean
  readonly mcpTool: boolean
  readonly stability: 'stable' | 'experimental'
  readonly destructive: boolean
}

/** Die Merkmale einer Operation (agenten-zugriff/40); hier stehen die Vorgaben. */
export const traitsOf = (operation: AgentOperation): OperationTraits => ({
  humanOnly: operation.callers === 'human',
  mcpTool: operation.mcpTool ?? false,
  stability: operation.stability ?? 'experimental',
  destructive: operation.destructive ?? false
})

/** Ist die Operation ein eigenes Werkzeug des MCP-Servers? */
export const isMcpTool = (operation: AgentOperation): operation is AgentCall =>
  isCall(operation) && traitsOf(operation).mcpTool

/** Ein JSON-Schema als Objekt. */
export type JsonObject = Readonly<Record<string, unknown>>

/** Der Werkzeugname einer Kennung am MCP-Server: `view.show` → `view_show`. */
export const toolNameOf = (id: string): string => id.replace('.', '_')

// Wer die Felder eines Eintrags ohne directWindow übernimmt, darf callers weiter frei festlegen.
type WindowMark<Direct extends true> = { readonly directWindow?: Direct }

/**
 * Legt eine Operation an. Die Form der Kennung (`<bereich>.<verb>`, klein) prüft der Test über `AGENT_OPERATIONS`
 * (`tests/unit/shared/agent-api/define-operation.test.ts`), nicht das Laden.
 */
// Der Typ behält `wholeProfile`: Nur deren Handler sieht einen Aufrufer ohne Umgebung (`CallerFor` am Tor).
export function defineOperation<
  const Id extends OperationIdText,
  Input extends AnySchema,
  Snapshot extends AnySchema,
  Change extends AnySchema,
  const Reason extends string,
  const Direct extends true = never
>(
  operation: AgentStream<Id, Input, Snapshot, Change, Reason> & WindowMark<Direct> & { readonly wholeProfile: true }
): AgentStream<Id, Input, Snapshot, Change, Reason> & WindowMark<Direct> & { readonly wholeProfile: true }
export function defineOperation<
  const Id extends OperationIdText,
  Input extends AnySchema,
  Snapshot extends AnySchema,
  Change extends AnySchema,
  const Reason extends string,
  const Direct extends true = never
>(
  operation: AgentStream<Id, Input, Snapshot, Change, Reason> & WindowMark<Direct>
): AgentStream<Id, Input, Snapshot, Change, Reason> & WindowMark<Direct>
export function defineOperation<
  const Id extends OperationIdText,
  Input extends AnySchema,
  Output extends AnySchema,
  const Reason extends string,
  const Direct extends true = never
>(
  operation: AgentCall<Id, Input, Output, Reason> & WindowMark<Direct> & { readonly wholeProfile: true }
): AgentCall<Id, Input, Output, Reason> & WindowMark<Direct> & { readonly wholeProfile: true }
export function defineOperation<
  const Id extends OperationIdText,
  Input extends AnySchema,
  Output extends AnySchema,
  const Reason extends string,
  const Direct extends true = never
>(
  operation: AgentCall<Id, Input, Output, Reason> & WindowMark<Direct>
): AgentCall<Id, Input, Output, Reason> & WindowMark<Direct>
export function defineOperation<Op extends AgentOperation>(operation: Op): Op {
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
