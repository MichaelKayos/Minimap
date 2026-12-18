// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die API v1 für Erweiterungen (erweiterungen/09, Q21, Architektur §6): eine Fläche für Haupt- und Renderer-Teile,
 * für Kern- und Nutzer-Erweiterungen (Q1, Q12). Gebaut wird sie aus dem Vertrag (`createExtensionApi` in
 * `./client.ts`), im Erweiterungs-Host über den MessagePort, im Fenster über `window.minimap`. Für Autoren steht
 * dieselbe Fläche im Typenpaket `@minimap/extension-api` (`packages/extension-api/`); ein Test hält beide gleich.
 *
 * Jede Funktion liefert einen Wert oder `{ reason }` aus einer geschlossenen Menge, nie eine Ausnahme oder einen
 * Satz (Ergebnisse statt Ausnahmen, `docs/architecture.md`). Nicht in v1: PTY und Schreiben in Terminals, der
 * Agent-Provider-Port, rohes Git, Benachrichtigungen und Töne (Q6, Q21). Die Gurte (`./guards.ts`) sind kein
 * Sicherheitsrand.
 *
 * Code startet beim ersten Gebrauch (Q17): Der Host lädt das Bündel einer Erweiterung erst, wenn ein Befehl läuft
 * oder eine Seite öffnet, und gibt ihr dann das Kontextobjekt (`ExtensionContext`) statt Composables im Setup
 * (`./lazy.ts`).
 */
import type { EventId } from '../brands';
import type { ExtPayload } from '../contract/events/extension';
import type { EventsApi } from '../contract/events/subscribe';
import type { PublishReason } from '../contract/extension-events';
import type { TicketChange } from '../workflow/model';
import type { Expectation } from './guards';
import type { CallReason, ExtensionEntry } from './own-contract';
export type { CallReason, ExtensionEntry, StandardSchema } from './own-contract';
export type { ExtEvent, ExtEventName, ExtPayload } from '../contract/events/extension';
export type { PublishReason } from '../contract/extension-events';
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
export interface SessionInfo {
    readonly id: string;
    readonly status: SessionWord;
    /** Vom Modell oder Nutzer, nur als Text zeigen. */
    readonly title?: string | undefined;
}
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
    readonly environment: EnvironmentApi;
    /** Ereignisse lesen (`on`, `since`), eigene `ext.<id>.*` senden (`publish`); die des Kerns nie (Q29, Q32). */
    readonly events: ExtensionEventsApi;
    /** Der eigene Vertrag mit dem Haupt-Teil (Q20). */
    readonly ext: OwnContractApi;
}
/** Was jeder Code der Erweiterung beim ersten Gebrauch bekommt (Q17). */
export interface ExtensionContext {
    readonly api: ExtensionApi;
    /** Meldet etwas an, das beim Abschalten endet (wie `scope.own` im Kern). */
    own(dispose: () => void): void;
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
    /** Läuft beim Abschalten, nach allem, was `own` bekam. */
    deactivate?(): void;
}
