/**
 * Die Formen des Aufrufkatalogs (cli-aufrufe/02, ADR 0045): Aufrufwege, ihre Einträge mit Rolle und Vorgabe, die
 * Abweichungen des Nutzers, die Werte je Aufruf und der fertige Aufruf (`CallPlan`). Reine Daten, ohne Node.
 */
import type { Refused } from '../file-problem'
import type { CliCallMessages } from '../i18n/cli-calls'
import type { ComposedInput } from '../prompts/compose'
import type { TemplateContext } from '../template-variables/types'
import type { CliProviderId } from './providers'

/**
 * Warum ein Konto nicht starten darf (mehrere-konten/04); die Session oder der Lauf braucht dann den Nutzer. Kein Grund
 * des Zusammensetzens (`CliCallReason`): Vorschau und Abweichungen in den Einstellungen kennen ihn nicht.
 */
export const ACCOUNT_STOPS = [
  // Das Konto des Aufrufs ist nicht mehr eingetragen; nie nimmt er dafür ein anderes.
  'account-missing',
  // Dasselbe Konto ist früher schon eingetragen (Q18).
  'account-duplicate',
  // Sein Ordner ist nicht zugänglich (mehrere-konten/08); die CLI legte ihn sonst leer neu an.
  'account-unreachable',
  // Der Nutzer hat es in diesem Projekt ausgeschaltet (mehrere-konten/18).
  'account-off',
  // Der Ordner ist ein Worktree, dessen Projekt sich nicht feststellen lässt, und es gibt Auswahlen (mehrere-konten/21).
  'project-unknown'
] as const
export type AccountStop = (typeof ACCOUNT_STOPS)[number]
export const isAccountStop = (reason: unknown): reason is AccountStop => ACCOUNT_STOPS.some((known) => known === reason)

/** Warum ein Konto gerade an diesem Ort nicht gilt: die Auswahl des Projekts (D19) oder ein unbekanntes Projekt (D24). */
export type ProjectStop = Extract<AccountStop, 'account-off' | 'project-unknown'>
export const isProjectStop = (reason: unknown): reason is ProjectStop =>
  reason === 'account-off' || reason === 'project-unknown'

/**
 * Warum ein Lauf ohne Nutzer auf sein Konto wartet (mehrere-konten/08): Er braucht den Nutzer oder das Ende des Limits
 * und weicht nie auf ein anderes Konto aus.
 */
export const ACCOUNT_HOLDS = ['signed-out', 'rate-limited', ...ACCOUNT_STOPS] as const
export type AccountHoldReason = (typeof ACCOUNT_HOLDS)[number]
export const isAccountHold = (reason: unknown): reason is AccountHoldReason =>
  ACCOUNT_HOLDS.some((known) => known === reason)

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

/** Gründe statt Ausnahmen (Spec „Gründe“), geschlossen. */
export const CLI_CALL_REASONS = ['program-missing', ...CLI_CALL_STOPS] as const
export type CliCallReason = (typeof CLI_CALL_REASONS)[number]

/** Warum der Startdienst nichts startet: Der Aufruf lässt sich nicht zusammensetzen, oder das Konto darf nicht. */
export type StartRefusal = CliCallReason | AccountStop
/** Ein Grund des Startdiensts, der einen Lauf mit seinem Wort anhält. */
export type CallStop = Exclude<StartRefusal, 'program-missing'>

/**
 * Warum ein Lauf gar nicht erst begann (cli-aufrufe/53), mit eigenem Wort in der Oberfläche (`failures.refusals`): Die
 * CLI fehlt, der Prompt ist zu lang (P6), der Startdienst hält an, oder das Konto darf nicht (mehrere-konten/04). Jeder
 * andere Grund kommt vom laufenden Prozess.
 */
export const CALL_REFUSALS = ['not-installed', 'too-large', ...CLI_CALL_STOPS, ...ACCOUNT_STOPS] as const
export type CallRefusal = (typeof CALL_REFUSALS)[number]
export const isCallRefusal = (reason: unknown): reason is CallRefusal => CALL_REFUSALS.some((known) => known === reason)

/**
 * Warum sich eine wartende Hintergrund-Session nicht fortsetzen lässt (agent-inbox/62): Ihr Datensatz mit den
 * Startoptionen ist nicht lesbar oder gehört nicht zu ihr, sie liefe ohne Nutzer mit „Alles erlauben“, sie hat keinen
 * Verlauf, oder Claude nennt sie zu lange ohne Prozess oder gar nicht.
 */
const SESSION_REFUSALS = [
  'session-options-unreadable',
  'session-bypass',
  'session-empty',
  'session-unreachable'
] as const
export type SessionRefusal = (typeof SESSION_REFUSALS)[number]

/** Warum ein wartender Lauf des Autopiloten seine Antwort sicher nicht bekam: der Aufruf oder die Session. */
export const RUN_REFUSALS = [...CALL_REFUSALS, ...SESSION_REFUSALS] as const
export type RunRefusal = (typeof RUN_REFUSALS)[number]
export const isRunRefusal = (reason: unknown): reason is RunRefusal => RUN_REFUSALS.some((known) => known === reason)

/** Ein Grund als Grund eines Laufs: `program-missing` heißt dort `not-installed`, die übrigen behalten ihr Wort. */
export const stopReasonOf = (reason: StartRefusal): CallStop | 'not-installed' =>
  reason === 'program-missing' ? 'not-installed' : reason
export const isCallStop = (reason: unknown): reason is CallStop =>
  isAccountStop(reason) || CLI_CALL_STOPS.some((known) => known === reason)

/** Ein Ergebnis, das ein Grund des Startdiensts ist, nicht einer des gestarteten Prozesses. */
export const isStartRefusal = (result: object): result is Refused<StartRefusal> =>
  'reason' in result && (result.reason === 'program-missing' || isCallStop(result.reason))

/** `present` und `absent` für Flags ohne Wert; ein Wert für Flags mit Wert, Schlüssel in `--settings` (als JSON) und Listen. */
export type CallValue = 'present' | 'absent' | { readonly value: string } | { readonly value: readonly string[] }
export type CallValues = Readonly<Record<string, CallValue>>

/**
 * `protocol`: fest, Minimap bricht ohne; `policy`: einstellbar (ab cli-aufrufe/08); `call`: je Aufruf von Minimap
 * gesetzt (Modell, Profil, Session-ID …), nie einstellbar.
 */
type CallRole = 'protocol' | 'policy' | 'call'

/** Die Folge, wenn ein Wert die Isolation lockert; ihr Wort steht unter `cliCalls.view.consequences` (Q48). */
export type CallConsequence = keyof CliCallMessages['view']['consequences']

/** Der Name eines Eintrags im Katalog der Texte (`cliCalls.entries`, de und en). */
type CliCallLabel = keyof CliCallMessages['entries']

export interface CallEntry {
  /** Stabil je Weg; Schlüssel der Abweichungen in `cli-calls.json` (cli-aufrufe/08). */
  readonly id: string
  /**
   * `config`: Codex `-c name=wert`, der Wert als JSON-Text; nie über `--help` geprüft. `rpc`: Parameter im Protokoll
   * statt in der Befehlszeile (Codex `thread/start`, `turn/start`), nur lesend (Q7), in `CallPlan.rpc`. `argument`: Wörter ohne Flag, etwa ein
   * Unterbefehl (`agy usage --json`); sein Wert ist die Liste der Wörter, `name` nur die Bezeichnung. `stdin`: eine
   * ganze Zeile vor der Eingabe (Steueranfrage an Claude Code, agenten-zugriff/27), `name` ihre Art.
   */
  readonly kind: 'flag' | 'config' | 'settings-key' | 'env' | 'rpc' | 'argument' | 'stdin'
  readonly role: CallRole
  /**
   * Flag, Schlüssel in `--settings` oder Name der Variable; `*` bei der Allowlist, ihr Wert sind die Namen, `present`
   * erbt die ganze Umgebung (`launchEnvironment` in `environment.ts`).
   */
  readonly name: string
  readonly default: CallValue
  readonly label: CliCallLabel
  /**
   * Nur und immer bei `policy` (cli-aufrufe/55): die Folge, wenn ein anderer Wert als die Vorgabe die Isolation lockert
   * (`callLoosening`), sonst `false`.
   */
  readonly loosens?: CallConsequence | false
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
  /** Auch der Nutzer darf das Flag zusätzlich setzen: Die CLI sammelt seine Werte, und keiner hebt einen anderen auf. */
  readonly shared?: true
  /** Zusatzargumente, mit denen der Aufruf nicht startet, solange dieser Eintrag einen Wert hat. */
  readonly bars?: readonly string[]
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

/** Ein fester Aufruf eines Wegs, der je Aufruf andere Wörter setzt (cli-aufrufe/10, Q19). */
export interface PathCall {
  /** Stabil je Weg; zugleich das Wort, mit dem die Oberfläche den Aufruf nennt. */
  readonly call: string
  /** Dieselben Werte wie beim Start; was erst der Aufruf kennt (Session, Zielordner), als Platzhalter. */
  readonly values: CallValues
}

/**
 * Die Sicherheitsregel eines Wegs, den niemand beaufsichtigt (always-on-agents Q15): Er läuft nie ohne Rückfragen. Die
 * Zusammensetzung wendet sie zuletzt an, nach Profil, Abweichungen und Werten je Aufruf.
 */
export interface UnattendedRule {
  /** Der Eintrag des Freigabemodus. */
  readonly entry: string
  /** Verbotene Modi und was stattdessen gilt. */
  readonly never: Readonly<Record<string, string>>
  /** Was für einen Modus gilt, den die Konfiguration der CLI ausblendet (`PerCall.hiddenModes`). */
  readonly hidden: Readonly<Record<string, string>>
}

export interface CallPath {
  /** `<anbieter>.<weg>` */
  readonly id: string
  readonly provider: CliProviderId
  readonly mode: CallMode
  /** Nur auf diesen Systemen (`<plattform>-<arch>`, etwa `win32-x64`); sonst `path-unsupported`. Fehlt: überall. */
  readonly systems?: readonly string[]
  /** Wohin und in welcher Art die Eingabe geht; ohne nimmt der Weg keine (Proben, `agy usage`, Befehle der Sessions). */
  readonly input?: ComposedInput['kind']
  /**
   * Welche Vorlagenvariablen der Weg kennt (Q26): `session` alle acht einer Session, das Modell nur mit einem Eintrag
   * `model`; `app` ohne Session und Ordner nur Anbieter, Datum und Sprache; `none` keine.
   */
  readonly knows: 'session' | 'app' | 'none'
  /** `single`: Die Vorschau zeigt einen Aufruf; eine Liste: je Aufruf (Proben, Befehle der Sessions) eine Zeile. */
  readonly calls: 'single' | readonly PathCall[]
  /** Der Aufruf der Probe mit der Hilfe dieses Wegs, wo er eine eigene hat (Q14); sonst die seines Anbieters. */
  readonly helpCall?: string
  /** Zusatzargumente gehen ungeprüft: Jeder Aufruf ist ein anderer Unterbefehl, die Hilfe nennt dessen Flags nicht. */
  readonly unchecked?: true
  /**
   * Flags und Codex-Schlüssel ohne Eintrag, die ein Zusatzargument trotzdem nicht setzt (`flag-locked`): Minimap gibt
   * dieselbe Sache auf einem anderen Weg, etwa den Server `minimap` im `config` des Threads.
   */
  readonly reserved?: readonly string[]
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
  /** Nur bei einem Weg ohne Klick des Nutzers (`claude.autopilot`). */
  readonly unattended?: UnattendedRule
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

/** Was je Aufruf dazukommt: Das gibt ein Anbieter dem Startdienst. */
export interface PerCall {
  /** Werte der Einträge mit Rolle `call`. */
  readonly values: CallValues
  /** Das Profil: seine Abbildung im Katalog setzt ihre Einträge vor den Werten je Aufruf. */
  readonly profile?: ChosenProfile
  /** Die Modi, die die Konfiguration der CLI ausblendet; wirkt nur auf Wegen mit `unattended`. */
  readonly hiddenModes?: readonly string[]
  /** Fehlt, wenn der Weg keine Eingabe nimmt oder dieser Aufruf keine hat (Terminal ohne Prompt). */
  readonly input?: ComposedInput
  /** Werte der Protokollvariablen, die der Weg nennt; sie kommen zuletzt. */
  readonly env?: Readonly<Record<string, string>>
  /** Die Variablen des Worktrees (`worktreeEnvironment`), unter den Zusatzvariablen (cli-aufrufe/52). */
  readonly worktree?: Readonly<Record<string, string>>
  /**
   * Der Weg, dessen Zusatzvariablen statt der eigenen gelten: Vor einem Start fragt `claude auth status` in genau seiner
   * Umgebung nach der Anmeldung (mehrere-konten/04).
   */
  readonly variablesOf?: string
  /** Die Hilfe der installierten CLI: Zusatzargumente, die sie nicht nennt, ergeben `flag-unknown`. */
  readonly help?: string
  /** Das System des Starts (`<plattform>-<arch>`), für Wege mit `systems`. */
  readonly system?: string
  /** Der Kontext der Vorlagenvariablen für Zusatzargumente und Zusatzvariablen (`uses` `cli`, cli-aufrufe/35). */
  readonly template?: TemplateContext
}

/** Der zusammengesetzte Aufruf eines Wegs, ohne Programm: Das ergänzt der Startdienst (`PreparedCall`), bei Claude die Plattform. */
export interface CallPlan {
  readonly path: string
  readonly provider: CallPath['provider']
  readonly mode: CallMode
  readonly args: readonly string[]
  /** Zusatz- und Protokollvariablen; was der Weg erbt, legt `launchEnvironment` darunter, bei Claude die Plattform. */
  readonly env: Readonly<Record<string, string>>
  readonly stdin: string
  /** Die Einträge `rpc` mit Wert als JSON-Text, nur lesend (Codex, Q7); fehlt bei Wegen ohne solche Einträge. */
  readonly rpc?: Readonly<Record<string, string>>
}
