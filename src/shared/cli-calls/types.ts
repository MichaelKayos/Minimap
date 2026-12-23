/**
 * Die Formen des Aufrufkatalogs (cli-aufrufe/02, ADR 0045): Aufrufwege, ihre Einträge mit Rolle und Vorgabe, die
 * Abweichungen des Nutzers, die Werte je Aufruf und der fertige Aufruf (`CallPlan`). Reine Daten, ohne Node.
 */
import type { Refused } from '../file-problem'
import type { CliCallMessages } from '../i18n/cli-calls'
import type { ComposedInput } from '../prompts/compose'
import type { TemplateContext } from '../template-variables/types'

/**
 * Die Gründe, die einen Lauf mit ihrem eigenen Wort anhalten; `program-missing` heißt dort wie ein fehlendes Programm.
 * Ein Tupel aus Wörtern, kein gefiltertes Feld: `turnFailureReasonSchema` breitet es aus, und so steht im Typenpaket
 * der Erweiterungs-API (`LastRunInfo.reason`) die Liste selbst, kein Verweis auf dieses Modul (erweiterungen/34).
 */
export const CLI_CALL_STOPS = [
  'program-incompatible',
  'flag-locked',
  'flag-unknown',
  'value-invalid',
  'path-unsupported'
] as const
export type CliCallStop = (typeof CLI_CALL_STOPS)[number]

/** Gründe statt Ausnahmen (Spec „Gründe“), geschlossen. */
export const CLI_CALL_REASONS = ['program-missing', ...CLI_CALL_STOPS] as const
export type CliCallReason = (typeof CLI_CALL_REASONS)[number]

/** Ein Grund als Grund eines Laufs: `program-missing` heißt dort `not-installed`, die übrigen behalten ihr Wort. */
export const stopReasonOf = (reason: CliCallReason): CliCallStop | 'not-installed' =>
  reason === 'program-missing' ? 'not-installed' : reason
export const isCliCallStop = (reason: unknown): reason is CliCallStop =>
  CLI_CALL_STOPS.some((known) => known === reason)

/** Ein Ergebnis, das ein Grund des Startdiensts ist, nicht einer des gestarteten Prozesses. */
export const isCliCallRefusal = (result: object): result is Refused<CliCallReason> =>
  'reason' in result && CLI_CALL_REASONS.some((reason) => reason === result.reason)

/** `present` und `absent` für Flags ohne Wert; ein Wert für Flags mit Wert, Schlüssel in `--settings` (als JSON) und Listen. */
export type CallValue = 'present' | 'absent' | { readonly value: string } | { readonly value: readonly string[] }
export type CallValues = Readonly<Record<string, CallValue>>

/**
 * `protocol`: fest, Minimap bricht ohne; `policy`: einstellbar (ab cli-aufrufe/08); `call`: je Aufruf von Minimap
 * gesetzt (Modell, Profil, Session-ID …), nie einstellbar.
 */
type CallRole = 'protocol' | 'policy' | 'call'

/** Der Name eines Eintrags im Katalog der Texte (`cliCalls.entries`, de und en). */
type CliCallLabel = keyof CliCallMessages['entries']

export interface CallEntry {
  /** Stabil je Weg; Schlüssel der Abweichungen in `cli-calls.json` (cli-aufrufe/08). */
  readonly id: string
  /**
   * `config`: Codex `-c name=wert`, der Wert als JSON-Text; nie über `--help` geprüft. `rpc`: Parameter im Protokoll
   * statt in der Befehlszeile (Codex `thread/start`, `turn/start`), nur lesend (Q7), in `CallPlan.rpc`. `argument`: Wörter ohne Flag, etwa ein
   * Unterbefehl (`agy usage --json`); sein Wert ist die Liste der Wörter, `name` nur die Bezeichnung.
   */
  readonly kind: 'flag' | 'config' | 'settings-key' | 'env' | 'rpc' | 'argument'
  readonly role: CallRole
  /**
   * Flag, Schlüssel in `--settings` oder Name der Variable; `*` bei der Allowlist, ihr Wert sind die Namen, `present`
   * erbt die ganze Umgebung (`launchEnvironment` in `environment.ts`).
   */
  readonly name: string
  readonly default: CallValue
  readonly label: CliCallLabel
  /** Tokens: in Vorschau und Protokoll gekürzt. */
  readonly secret?: true
  /** Name in `--help`, wenn er vom Flag abweicht (`-p` → `--print`); `false`: nicht über `--help` geprüft. */
  readonly help?: string | false
  /** Nur bei `--settings`: sein Wert ist das JSON der Einträge `settings-key`, in deren Folge. */
  readonly gathers?: 'settings-key'
  /** Entfällt, solange ein anderer Eintrag diesen Wert hat (Regel der Zusammensetzung). */
  readonly dropWith?: { readonly entry: string; readonly value: string }
  /** Flag und Wert in einem Argument (`--print=<prompt>`), nicht in zweien. */
  readonly joined?: true
  /** Der Wert kommt aus der fertigen Eingabe des Prompt-Moduls: ihr Text oder ihr Ausgabeschema (cli-aufrufe/05). */
  readonly takes?: 'input' | 'schema'
  /** Nur bei `protocol`: Minimap setzt den Wert je Aufruf (`--print-timeout`); einstellbar ist er nie. */
  readonly perCall?: true
}

/** Die Kennungen der Berechtigungsprofile (cli-aufrufe/28, Q10): ein Satz, je Weg eine Teilmenge. */
export const PROFILE_IDS = ['read-only', 'approval', 'workspace', 'full'] as const
export type ProfileId = (typeof PROFILE_IDS)[number]

/** Ein Wert, den erst der Aufruf kennt: die Regeln aus `settings.json` des Nutzers (Turn-`full`, „Nutzerregeln“). */
export interface ProfileSource {
  readonly source: 'user-rules'
}

/**
 * Ein Eintrag der Abbildung eines Profils (cli-aufrufe/28, Q16): setzt den Wert eines Eintrags des Wegs, solange
 * dieses Profil gewählt ist. `protocol`: fest (sperrt Schreiben in `read-only`, oder das Protokoll prüft ihn);
 * `policy`: einstellbar (cli-aufrufe/29).
 */
export interface ProfileEntry {
  readonly profile: ProfileId
  /** Die Kennung des Eintrags im Weg. */
  readonly entry: string
  readonly role: 'protocol' | 'policy'
  readonly value: CallValue | ProfileSource
  /** Gilt nur mit Shell: der Unterwahl `shell` (Claude-Chat) oder dem Shell-Werkzeug (Codex); dann nach den übrigen. */
  readonly shell?: true
}

/** Das gewählte Profil eines Aufrufs. `userRules`: die Regeln des Nutzers als JSON-Text, für `user-rules`. */
export interface ChosenProfile {
  readonly id: ProfileId
  readonly shell?: boolean | undefined
  readonly userRules?: string | undefined
}

/**
 * Wie der Startdienst den Prozess startet (Spec „Zusammensetzung und Start“): über Pipes, einmal ausgeführt mit
 * gesammelter Ausgabe (`run`) oder als Befehl für die PTY (`terminal`).
 */
type CallMode = 'pipe' | 'run' | 'terminal'

export interface CallPath {
  /** `<anbieter>.<weg>` */
  readonly id: string
  readonly provider: 'claude' | 'codex' | 'antigravity' | 'minimap'
  readonly mode: CallMode
  /** Nur auf diesen Systemen (`<plattform>-<arch>`, etwa `win32-x64`); sonst `path-unsupported`. Fehlt: überall. */
  readonly systems?: readonly string[]
  /** Wohin und in welcher Art die Eingabe geht; ohne nimmt der Weg keine (Proben, `agy usage`, Befehle der Sessions). */
  readonly input?: ComposedInput['kind']
  /** In der Folge der Befehlszeile. */
  readonly entries: readonly CallEntry[]
  /** Die Abbildung der Profile, die der Weg anbietet (cli-aufrufe/28); ein anderes Profil ist `value-invalid`. */
  readonly profiles?: readonly ProfileEntry[]
  /** Die Modi, auf die eine Abweichung der Abbildung den Modus des Wegs setzen kann (Q16, Q41); ohne Modus fehlt es. */
  readonly modes?: readonly string[]
  /**
   * Der Weg, dessen Abbildung mit ihren Abweichungen die Werte des Profils hier gibt (Q44): `claude.background` nimmt
   * die von `claude.terminal`. Die eigene Abbildung bleibt fest und dient nur der Anzeige.
   */
  readonly profilesFrom?: string
}

/** Eine Zusatzvariable des Nutzers; `secret`: in Vorschau und Protokoll gekürzt (Q14). */
export interface ExtraVariable {
  readonly name: string
  readonly value: string
  readonly secret?: true | undefined
}

/** Abweichungen eines Wegs aus `userData/cli-calls.json` (cli-aufrufe/08, `paths.<weg>`). */
export interface PathOverrides {
  /** Nur Richtlinieneinträge: geändert oder entfernt (`absent`). */
  readonly entries?: CallValues
  /** Zusatzargumente als Liste, nie Shell-Text; nach den Einträgen. */
  readonly extra?: readonly string[]
  /** Zusatzvariablen, Name und Wert, vor den Protokollvariablen. */
  readonly env?: readonly ExtraVariable[]
  /** Abweichungen der Profilabbildung je Profil und Eintrag (cli-aufrufe/29); `read-only` nie. */
  readonly profiles?: ProfileOverrides
}

/**
 * Wo die Abweichungen einer Zeile der Abbildung stehen (Q42): `<profil>` für die Zeilen ohne Shell, `<profil>+shell`
 * für die mit `shell: true`.
 */
export type ProfileKey = ProfileId | `${ProfileId}+shell`

/** Je Profil und Zeile die geänderten oder entfernten Werte seiner Abbildung (`paths.<weg>.profiles`, cli-aufrufe/29). */
export type ProfileOverrides = Readonly<Partial<Record<ProfileKey, CallValues>>>

/** Die gespeicherten Abweichungen eines Wegs, wie der Startdienst sie je Start fragt. */
export type StoredOverrides = (pathId: string) => PathOverrides

/** Was je Aufruf dazukommt. */
export interface PerCall {
  /** Werte der Einträge mit Rolle `call`. */
  readonly values: CallValues
  /** Das Profil: seine Abbildung im Katalog setzt ihre Einträge vor den Werten je Aufruf. */
  readonly profile?: ChosenProfile
  /** Fehlt, wenn der Weg keine Eingabe nimmt oder dieser Aufruf keine hat (Terminal ohne Prompt). */
  readonly input?: ComposedInput
  /** Werte der Protokollvariablen, die der Weg nennt; sie kommen zuletzt. */
  readonly env?: Readonly<Record<string, string>>
  /** Die Hilfe der installierten CLI: Zusatzargumente, die sie nicht nennt, ergeben `flag-unknown`. */
  readonly help?: string
  /** Das System des Starts (`<plattform>-<arch>`), für Wege mit `systems`. */
  readonly system?: string
  /** Der Kontext der Vorlagenvariablen für Zusatzargumente und Zusatzvariablen (`uses` `cli`, cli-aufrufe/35). */
  readonly template?: TemplateContext
}

/** Der Aufruf, den der Port startet. Das Programm sucht bisher die Plattform (`provider`), cli-aufrufe/07 den Port. */
export interface CallPlan {
  readonly path: string
  readonly provider: CallPath['provider']
  readonly mode: CallMode
  readonly args: readonly string[]
  /** Zusatz- und Protokollvariablen; die Allowlist wendet die Plattform auf ihre Umgebung an. */
  readonly env: Readonly<Record<string, string>>
  readonly stdin: string
  /** Die Einträge `rpc` mit Wert als JSON-Text, nur lesend (Codex, Q7); fehlt bei Wegen ohne solche Einträge. */
  readonly rpc?: Readonly<Record<string, string>>
}

/** Was ein Anbieter dem Startdienst je Aufruf gibt. */
export interface CallRequest extends PerCall {
  readonly overrides?: PathOverrides
}
