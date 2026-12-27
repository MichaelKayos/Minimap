// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die API v1 für Erweiterungen (erweiterungen/09, Q21, Architektur §6): eine Fläche für Haupt- und Renderer-Teile,
 * für Kern- und Nutzer-Erweiterungen (Q1, Q12). Gebaut wird sie aus dem Vertrag (`createExtensionApi` in
 * `./client.ts`), im Erweiterungs-Host über den MessagePort, im Fenster über `window.minimap`. Für Autoren steht
 * dieselbe Fläche im Typenpaket `@minimap/extension-api` (`packages/extension-api/`); ein Test hält beide gleich.
 *
 * Jede Funktion liefert einen Wert oder `{ reason }` aus einer geschlossenen Menge, nie eine Ausnahme oder einen
 * Satz (Ergebnisse statt Ausnahmen, `docs/architecture.md`). Nicht in v1: PTY und Schreiben in Terminals, der
 * Agent-Provider-Port, rohes Git, Benachrichtigungen und Töne (Q6, Q21); Git nur über benannte Lesefunktionen
 * (`git`, architecture/132). Die Gurte (`./guards.ts`) sind kein Sicherheitsrand.
 *
 * Code startet beim ersten Gebrauch (Q17): Der Host lädt das Bündel einer Erweiterung erst, wenn ein Befehl läuft
 * oder eine Seite öffnet, und gibt ihr dann das Kontextobjekt (`ExtensionContext`) statt Composables im Setup
 * (`./lazy.ts`).
 */
import type { AbsolutePath, EventId } from '../brands';
import type { PayloadOf } from '../contract/events';
import type { ExtPayload } from '../contract/events/extension';
import type { EventsApi } from '../contract/events/subscribe';
import type { PublishReason } from '../contract/extension-events';
import type { NativeReason } from '../sessions/native-reason';
import type { Expectation } from './guards';
import type { InterceptHandler, InterceptLevel, InterceptReason } from './intercept';
import type { CallReason, ExtensionEntry } from './own-contract';
export type { CallReason, ExtensionEntry, StandardSchema } from './own-contract';
export type { ExtEvent, ExtEventName, ExtPayload } from '../contract/events/extension';
export type { PublishReason } from '../contract/extension-events';
export type { InterceptAnswer, InterceptHandler, InterceptLevel, InterceptReason, InterceptTaskKind, InterceptValue, RunStep, StepOf, TaskStep } from './intercept';
/** Ein Ergebnis, das nicht ging, mit einem Grund aus der Menge `R`. */
export interface Refusal<R extends string> {
    readonly reason: R;
}
/** Wieder abmelden; zweimal schadet nicht. */
export type Unsubscribe = () => void;
/** Ein gelesener Stand einer Textdatei. `version` geht unverändert an `update` zurück (`expect`). */
export interface FileText {
    readonly text: string;
    readonly version: string;
}
export type ReadReason = 'not-open' | 'missing' | 'not-a-file' | 'outside' | 'too-large' | 'not-text' | 'failed';
/** `expect-required` und `blocked` sind die Gurte (Q6); die übrigen kommen vom Datei-Port. */
export type UpdateReason = 'expect-required' | 'blocked' | ReadReason | 'locked' | 'changed' | 'exists' | 'denied' | 'no-space' | 'read-only';
export interface FilesApi {
    /** Liest eine Textdatei der Umgebung (`entry` relativ, mit `/`). */
    read(environment: string, entry: string): Promise<FileText | Refusal<ReadReason>>;
    /**
     * Ersetzt eine Textdatei: nur mit `expect` (die gelesene `version`, oder `'absent'` für eine neue Datei), sonst
     * `expect-required`. Dateien von Claude Code (`.claude/`, `.mcp.json`, `CLAUDE.md` …) sind `blocked`.
     */
    update(environment: string, entry: string, text: string, options: {
        readonly expect: Expectation;
    }): Promise<{
        readonly version: string;
    } | Refusal<UpdateReason>>;
    /**
     * Meldet jeden neuen Stand der Datei, zuerst den jetzigen. Folgt dem Wächter der App (`files.changed`), der nur
     * Ordner beobachtet, die ein Fenster zeigt; für andere Dateien `poll`.
     */
    follow(environment: string, entry: string, handler: (state: FileText | Refusal<ReadReason>) => void): Unsubscribe;
    /** Liest die Datei alle `everyMs` (mindestens 1000, Vorgabe 5000) und meldet jeden neuen Stand. */
    poll(environment: string, entry: string, handler: (state: FileText | Refusal<ReadReason>) => void, options?: {
        readonly everyMs?: number;
    }): Unsubscribe;
}
/** Der Status einer Session als Wort (Q6: Status immer als Wort). */
export type SessionWord = 'needs-you' | 'free' | 'running' | 'ended' | 'unknown';
/** Wie der letzte Lauf einer nativen Session ausging, wie `result` in `session.run-finished`. */
export type RunOutcome = 'completed' | 'interrupted' | 'failed' | 'unknown';
/**
 * Der letzte Lauf einer nativen Session (session-ereignisse/07, Q15). `reason` steht nur bei `failed`: ein Wort aus
 * einer geschlossenen Liste des Kerns (`nativeReason`), kein Text, keine Zahl.
 */
export type LastRunInfo = {
    readonly result: 'failed';
    readonly reason: NativeReason;
} | {
    readonly result: Exclude<RunOutcome, 'failed'>;
};
interface SessionInfoBase {
    readonly id: string;
    readonly status: SessionWord;
    /** Vom Modell oder Nutzer, nur als Text zeigen. */
    readonly title?: string | undefined;
}
/** Eine Session aus `claude agents`; ihr Anbieter ist immer `claude`. */
export interface CliSessionInfo extends SessionInfoBase {
    readonly kind: 'cli';
    readonly provider: 'claude';
}
/** Eine native Session aus dem Register der App (Claude oder Codex), wie `kind: 'native'` in `session.*`. */
export interface NativeSessionInfo extends SessionInfoBase {
    readonly kind: 'native';
    /** Der Anbieter, wie `provider` in `session.*`. */
    readonly provider: string;
    /** Fehlt, solange die Session keinen Lauf beendet hat. */
    readonly lastRun?: LastRunInfo | undefined;
}
/** Ein Eintrag von `sessions.list`: `kind` und `provider` wie in `session.*` (Q14). */
export type SessionInfo = CliSessionInfo | NativeSessionInfo;
export interface SessionsApi {
    list(environment: string): Promise<{
        readonly sessions: readonly SessionInfo[];
    } | Refusal<'not-open'>>;
    status(environment: string, sessionId: string): Promise<{
        readonly status: SessionWord;
    } | Refusal<'not-open' | 'unknown'>>;
    /**
     * Startet eine Session über den Ablauf „Neue Session“: Das Fenster der Umgebung öffnet den Dialog mit der Vorlage
     * (ID einer Session-Vorlage), der Nutzer startet. Nie zwei Schreiber in einer Session; kein Schreiben ins Terminal.
     */
    start(environment: string, options: {
        readonly template: string;
    }): Promise<{
        readonly asked: true;
    } | Refusal<'not-open' | 'unknown-template'>>;
}
/** Ein Ticket, wie das Board es liest. `hash` ist der gelesene Stand für `writeTicket`. */
export interface TicketInfo {
    readonly path: string;
    readonly feature: string;
    readonly number: string;
    readonly title: string;
    readonly type: string;
    readonly status: string;
    readonly stage: string;
    readonly markdown: string;
    readonly hash: string;
}
export type TicketReason = 'not-open' | 'changed' | 'blocked' | 'criteria' | 'closed' | 'column' | 'triage' | 'outside' | 'unsupported' | 'gone' | 'limit' | 'sunset' | 'missing' | 'failed';
/**
 * Eine Änderung an einem Ticket über `writeTicket` (erweiterungen/34): Spalte, Kriterien, Schließen, Archivieren,
 * Referenzen und Status von Hand. Prüfpläne und die Verknüpfung mit Sessions gehören nicht zur API v1.
 */
export type TicketChange = {
    kind: 'stage';
    stage: string;
}
/** `label` sagt, welches Kriterium gemeint ist; die Stelle allein kann sich verschoben haben. */
 | {
    kind: 'criterion';
    index: number;
    label: string;
    checked: boolean;
} | {
    kind: 'addCriterion';
    label: string;
} | {
    kind: 'removeCriterion';
    index: number;
    label: string;
}
/** Schließt das Ticket; `reopen` holt es mit dem bisherigen Status zurück. */
 | {
    kind: 'resolve';
} | {
    kind: 'reopen';
}
/** Archiviert das Ticket; `restore` holt es mit dem bisherigen Status zurück. */
 | {
    kind: 'archive';
} | {
    kind: 'restore';
} | {
    kind: 'addReference';
    path: string;
} | {
    kind: 'removeReference';
    path: string;
} | {
    kind: 'status';
    status: 'needs-triage' | 'needs-info' | 'ready-for-agent' | 'ready-for-human' | 'wontfix';
};
export interface TicketsApi {
    list(environment: string): Promise<{
        readonly tickets: readonly TicketInfo[];
    } | Refusal<'not-open'>>;
    read(environment: string, path: string): Promise<{
        readonly ticket: TicketInfo;
    } | Refusal<'not-open' | 'missing'>>;
    /** Ändert ein Ticket nur über `writeTicket`, wenn es noch den Stand `hash` hat; sonst `changed`. */
    writeTicket(environment: string, path: string, options: {
        readonly hash: string;
        readonly change: TicketChange;
    }): Promise<{
        readonly ticket: TicketInfo;
    } | Refusal<TicketReason>>;
}
export interface CommandsApi {
    /**
     * Führt einen eigenen Befehl `<id>.<befehl>` aus `contributes.commands` aus oder einen Befehl des App-Menüs aus der
     * Freigabeliste (stabile ID, `docs/breaking-changes.md`): Ansicht und Navigation. Befehle zu Erweiterungen,
     * Vertrauen, Neustart, Diagnose, Einstellungen oder Beenden sind `not-allowed`.
     */
    run(id: string): Promise<{
        readonly ran: true;
    } | Refusal<'no-window' | 'unknown-command' | 'not-allowed' | 'failed'>>;
}
/** Ein Wert einer Einstellung, wie das Manifest sie erklärt. */
export type SettingValue = boolean | number | string;
export interface SettingsApi {
    /** Alle Einstellungen der Erweiterung, jede mit ihrer Vorgabe, wenn nichts oder Falsches gespeichert ist. */
    get(environment?: string): Promise<Readonly<Record<string, SettingValue>>>;
    /** Setzt eine Einstellung aus dem Manifest; eine mit `scope: 'folder'` braucht die Umgebung. */
    set(key: string, value: SettingValue, environment?: string): Promise<{
        readonly saved: true;
    } | Refusal<'unknown-setting' | 'invalid-value' | 'not-open' | UpdateReason>>;
}
export interface DataApi {
    /** Die Daten der Erweiterung aus ihrem Ordner in den Nutzerdaten; `{}`, wenn es keine gibt. Kein `localStorage`. */
    loadData(): Promise<{
        readonly data: Readonly<Record<string, unknown>>;
    } | Refusal<'unreadable'>>;
    /** Ersetzt die Daten (ein JSON-Objekt bis 1 MB). */
    saveData(data: Readonly<Record<string, unknown>>): Promise<{
        readonly saved: true;
    } | Refusal<'failed' | 'too-large'>>;
}
/** Zeilen ins Protokoll der App, mit der Kennung der Erweiterung. Keine Inhalte von Nutzern. */
export interface ExtensionLogger {
    error(text: string): void;
    warn(text: string): void;
    info(text: string): void;
    debug(text: string): void;
}
export interface EnvironmentApi {
    /** Der aktive Ordner: der des Fensters, im Host der des Fensters mit dem Fokus. */
    active(): Promise<{
        readonly environment: string;
    } | Refusal<'none'>>;
}
/**
 * Der Stand einer Arbeitskopie (architecture/132): dieselben Kennungen und Wörter wie die Ereignisse `git.*`, damit
 * eine Erweiterung beim Start liest und danach den Ereignissen folgt. `checkout` ist `''` für den Hauptordner, sonst
 * der Name des Worktrees unter `.git/worktrees/`; `branch` ist `''` bei losgelöstem HEAD, `head` `null` ohne Commit.
 */
export interface GitState {
    readonly checkout: PayloadOf<'git.branch-changed'>['checkout'];
    readonly branch: PayloadOf<'git.branch-changed'>['to'];
    readonly head: PayloadOf<'git.head-moved'>['to'] | null;
    readonly status: PayloadOf<'git.status-changed'>['state'];
    readonly upstream: PayloadOf<'git.upstream-changed'>['state'];
}
/**
 * `unknown-environment`: kein Fenster zeigt den Ordner; `no-git`: kein nutzbares `git`; `not-a-repository`: kein
 * Repository; `unknown-checkout`: keine solche Arbeitskopie; `failed`: Git sagte gerade nichts Festes, später noch
 * einmal.
 */
export type GitStateReason = 'unknown-environment' | 'no-git' | 'not-a-repository' | 'unknown-checkout' | 'failed';
/** Git nur lesen, mit benannten Funktionen (Q21): kein Schreiben, kein freier Git-Befehl. */
export interface GitApi {
    /** Branch, HEAD, Zustand und Upstream einer Arbeitskopie der Umgebung; ohne `checkout` die Umgebung selbst. */
    state(environment: string, checkout?: string): Promise<GitState | Refusal<GitStateReason>>;
}
/** Der eigene Vertrag `ext.<id>.*` (erweiterungen/12, Q20): der Renderer-Teil ruft den Haupt-Teil im Erweiterungs-Host. */
export interface OwnContractApi {
    /**
     * Ruft den Eintrag `entry` des Haupt-Teils: prüft `input` vor dem Senden und die Antwort mit den Schemas des
     * Eintrags; der Host prüft mit denselben. Im Haupt-Teil selbst `not-running`.
     */
    call<I, O>(entry: ExtensionEntry<I, O>, input: I): Promise<{
        readonly output: O;
    } | Refusal<CallReason>>;
}
/**
 * Ereignisse in der API v1 (erweiterungen/16, Q29–Q32): die des Kerns und eigene `ext.<id>.*` lesen (`on`, `since`),
 * nie eingreifen. Ereignisse einer anderen Erweiterung nur, wenn sie in `uses` steht (Q22); sonst meldet `on` nichts
 * an, und `since` lässt sie aus.
 */
export interface ExtensionEventsApi extends EventsApi {
    /**
     * Sendet ein eigenes Ereignis `ext.<eigene id>.<was-geschah>`, wie das Manifest es unter `events` erklärt. Der Kern
     * prüft Absender und Nutzlast und vergibt `id` und `at`. Ein Ereignis des Kerns oder einer fremden Kennung ist
     * `not-own`.
     */
    publish(name: string, payload: ExtPayload): Promise<{
        readonly id: EventId;
    } | Refusal<PublishReason>>;
}
export interface ExtensionApi {
    /** Die Kennung der Erweiterung, wie im Manifest. */
    readonly id: string;
    readonly files: FilesApi;
    readonly sessions: SessionsApi;
    readonly tickets: TicketsApi;
    readonly commands: CommandsApi;
    readonly settings: SettingsApi;
    readonly data: DataApi;
    readonly logger: ExtensionLogger;
    /** Nur im Haupt-Teil für im Manifest erklärte Messungen. Der Host bestimmt Quelle, Zeit und Ordner. */
    readonly diagnostics?: {
        start(operation: string): ((outcome: 'ok' | 'failed') => void) | undefined;
    };
    readonly environment: EnvironmentApi;
    /** Ereignisse lesen (`on`, `since`), eigene `ext.<id>.*` senden (`publish`); die des Kerns nie (Q29, Q32). */
    readonly events: ExtensionEventsApi;
    /** Git lesen: Stand einer Arbeitskopie wie in `git.*` (architecture/132). */
    readonly git: GitApi;
    /** Der eigene Vertrag mit dem Haupt-Teil (Q20). */
    readonly ext: OwnContractApi;
    /** Eingriffe vor Lauf und Aufgabe (architecture/136). */
    readonly workflows: WorkflowsApi;
    /** Das eigene Wort in der Statusleiste (erweiterungen/28). */
    readonly status: StatusApi;
}
/**
 * Das Statuswort einer Erweiterung (erweiterungen/28): ein Wort aus dem eigenen Katalog in der Statusleiste einer
 * Umgebung, höchstens eins je Erweiterung, ohne eigene Farbe. Es gilt das zuletzt gesetzte.
 */
export interface StatusApi {
    /**
     * Setzt das Wort, einen Schlüssel aus `contributes.status.words` des Manifests (sonst `unknown-word`);
     * `undefined` nimmt es weg. Ohne Weg zur Statusleiste ist es `not-running`.
     */
    set(word: string | undefined): Promise<{
        readonly set: true;
    } | Refusal<'unknown-word' | 'not-running'>>;
}
/**
 * Eingriffe in Workflows (architecture/136): vor dem Lauf (`run`) und vor jeder Aufgabe (`task`) fragt der Kern die
 * Eingreifer, zuerst die Kern-Erweiterungen, dann die Nutzer-Erweiterungen. Anders als Ereignisse hält ein Eingriff
 * den Schritt an, bis die Antwort da ist, höchstens 5 s; ein Ausfall hält den Lauf an (fail-closed).
 */
export interface WorkflowsApi {
    /**
     * Meldet den Handler einer Ebene an, die das Manifest unter `intercepts` erklärt (sonst `not-declared`), nur im
     * Haupt-Teil (sonst `not-main`). Ein zweiter Handler derselben Ebene ersetzt den ersten. Er antwortet mit
     * `{ allow: true }`, `{ allow: true, change }` (nur Felder aus `step.fields`) oder `{ reject }` mit einem Grund aus
     * `intercepts.<ebene>.reasons`.
     */
    intercept<L extends InterceptLevel>(level: L, handler: InterceptHandler<L>): Unsubscribe | Refusal<InterceptReason>;
}
/** Was jeder Code der Erweiterung beim ersten Gebrauch bekommt (Q17). */
export interface ExtensionContext {
    readonly api: ExtensionApi;
    /** Meldet etwas an, das beim Abschalten endet (wie `scope.own` im Kern). */
    own(dispose: () => void): void;
}
/**
 * `message-delivery` aus dem Haupt-Teil (erweiterungen/35): stellt eine Nachricht des Workflows einem Menschen zu.
 * `uncertain`: vielleicht zugestellt (der Workflow meldet `unknown`); `unavailable`: sicher nicht (wie ohne Anbieter).
 * Der Kern prüft Eingabe und Antwort mit den Schemas der Fähigkeit; eine ungültige Antwort gilt als `unavailable`.
 */
export interface MessageDeliveryOffer {
    deliver(input: {
        readonly environment: AbsolutePath;
        readonly text: string;
        readonly target: string;
    }): Promise<{
        readonly value: {
            readonly threadId: string;
        };
    } | Refusal<'uncertain' | 'unavailable'>>;
}
/**
 * Der Zähler eines Ribbon-Bereichs einer Nutzer-Erweiterung (erweiterungen/29): was dich braucht (Zahl auf dem Symbol
 * und in der Summe der Titelzeile), sonst ein Wort, sonst eine bloße Zahl. `word` ist ein Schlüssel des eigenen
 * Katalogs, nie ein fertiger Text (Q6); ganze Zahlen ab 0.
 */
export interface UserAreaCount {
    readonly needs?: number;
    readonly count?: number;
    readonly word?: string;
}
/**
 * Wie die Ansicht einer Inhaltsart ihre Datei sieht (erweiterungen/24), gemeldet mit `mode`: `loading` lädt noch,
 * `edit` und `readOnly` zeigen die Datei, bei `invalidAtStart` und `tooLarge` zeigt das Feld den Quelltext mit dem
 * Hinweis `notice`, bei `unavailable` den Quelltext ohne Hinweis.
 */
export type PaneViewMode = 'loading' | 'edit' | 'readOnly' | 'invalidAtStart' | 'tooLarge' | 'unavailable';
/**
 * Die Ansicht einer Inhaltsart aus `contributes.paneKinds` im Renderer-Teil (erweiterungen/24). `component` ist eine
 * Vue-Komponente mit den Props `path`, `pane`, `active` und `context` (das Kontextobjekt); sie meldet `mode`
 * (`PaneViewMode`) und `close`. Sie schreibt ihre Datei allein, kein Texteditor daneben. `notice` ist ein Schlüssel
 * des eigenen Katalogs: der Hinweis über dem Quelltext, wenn sie die Datei nicht darstellt.
 */
export interface ExtensionPaneKind {
    readonly component: object;
    readonly notice: string;
}
/** Was ein Bündel einer Erweiterung exportiert (`export default defineExtension({ … })`). */
export interface ExtensionModule {
    /** Läuft einmal beim ersten Gebrauch, vor dem ersten Befehl. */
    activate?(context: ExtensionContext): void | Promise<void>;
    /** Je Befehl aus `contributes.commands` des Manifests sein Handler. */
    readonly commands?: Readonly<Record<string, (context: ExtensionContext) => void | Promise<void>>>;
    /**
     * Je Seite aus `contributes.pages` ihre Vue-Komponente (erweiterungen/10). Der Host zeigt sie im Hauptbereich und
     * gibt ihr das Kontextobjekt als Prop `context`; `vue` kommt vom Host (Q14). Ein Objekt, weil dieses Modul Vue nicht
     * kennt.
     */
    readonly pages?: Readonly<Record<string, object>>;
    /**
     * Nur im Haupt-Teil: die Einträge des eigenen Vertrags `ext.<id>.*` (Q20) und je Eintrag sein Handler. Der Host
     * prüft Eingabe und Ausgabe mit den Schemas des Eintrags; der Renderer-Teil ruft ihn mit `api.ext.call`.
     */
    readonly contract?: readonly ExtensionEntry[];
    readonly handlers?: Readonly<Record<string, (input: never, context: ExtensionContext) => unknown>>;
    /**
     * Je Fähigkeit des Kerns aus `capabilities` des Manifests ihre Umsetzung, im Bündel der Seite der Fähigkeit: im
     * Renderer-Teil etwa `'agent-directory'` mit `profiles()` und `defaults()` (erweiterungen/26), im Haupt-Teil
     * `'message-delivery'` mit `deliver` (erweiterungen/35, über den Erweiterungs-Host). Der Kern lädt das Bündel beim
     * ersten Gebrauch und prüft Eingabe und Antwort mit den Schemas der Fähigkeit.
     */
    readonly capabilities?: Readonly<Record<string, object>> & {
        readonly 'message-delivery'?: MessageDeliveryOffer;
    };
    /**
     * Je Ribbon-Bereich aus `contributes.ribbonAreas` seine Liste in der Seitenleiste (erweiterungen/29): eine
     * Vue-Komponente mit dem Kontextobjekt als Prop `context`, wie Seiten; sie bietet `focusList()` für „Gehe zu“. Sie
     * lädt beim ersten Öffnen des Bereichs. Fehlt eine, die das Manifest nennt, gilt das Bündel als nicht geladen.
     */
    readonly sidebarLists?: Readonly<Record<string, object>>;
    /**
     * Je Ribbon-Bereich optional sein Zähler (erweiterungen/29): liest Stores, keine Composables, und rechnet schnell;
     * das Ribbon ruft ihn in seiner Rechnung. Er gilt erst, wenn das Bündel geladen ist (Q17); was er wirft oder ein
     * Ergebnis, das nicht passt, zeigt keinen Zähler.
     */
    readonly ribbonCount?: Readonly<Record<string, (context: ExtensionContext) => UserAreaCount>>;
    /**
     * Der eigene Abschnitt in den Einstellungen (erweiterungen/29) unter der Zeile der Erweiterung, mit Prop `context`;
     * Pflicht, wenn das Manifest `contributes.settingsSection: true` sagt. Er lädt beim Aufklappen.
     */
    readonly settingsSection?: object;
    /**
     * Nur im Renderer-Teil: je Inhaltsart aus `contributes.paneKinds` ihre Ansicht im Feld (erweiterungen/24). Fehlt
     * eine Art des Manifests oder steht ihr `notice` nicht in `messages.en`, lädt das Bündel nicht (`load-failed`).
     */
    readonly paneKinds?: Readonly<Record<string, ExtensionPaneKind>>;
    /** Läuft beim Abschalten, nach allem, was `own` bekam. */
    deactivate?(): void;
}
