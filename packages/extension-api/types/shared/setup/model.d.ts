// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
import type { FileReason } from '../file-problem';
import type { Language } from '../i18n';
/** Das Kennzeichen der Einrichtung im Ordner. */
export declare const SETUP_PATH: import("../brands").EntryPath;
/** Die Fassung des Formats von `.minimap/setup.json`. */
export declare const SETUP_VERSION = 1;
/** Der vorbelegte Ticket-Ordner. */
export declare const DEFAULT_TICKET_ROOT = ".scratch";
/** Die eingebauten Vorlagen für Inhalte. */
export declare const setupTemplateIds: readonly ["agents", "agents-section", "claude-import", "glossary", "issue-tracker", "triage-labels", "domain", "adr-readme", "feature-spec", "feature-ticket", "init-session"];
export type SetupTemplateId = (typeof setupTemplateIds)[number];
/** Woher der Inhalt kam: eingebaut oder eine Benutzervorlage im Benutzerdatenordner. */
export type SetupSource = 'builtin' | 'user';
/** `file`: angelegt. `section`: Abschnitt eingefügt. `skipped`: war da, unberührt. */
export type SetupMode = 'file' | 'section' | 'skipped';
export interface SetupFileEntry {
    template: SetupTemplateId;
    templateVersion: number;
    source: SetupSource;
    mode: SetupMode;
    /** SHA-256 des Geschriebenen (bei `section` nur des Abschnitts), als `sha256:<hex>`. Fehlt bei `skipped`. */
    hash?: string;
}
/** Der Inhalt von `.minimap/setup.json`. */
export interface SetupRecord {
    version: number;
    /** App-Version der letzten Einrichtung. */
    minimap: string;
    /** Sprache der erzeugten Dateien. */
    language: Language;
    /** Die Datei mit dem Minimap-Abschnitt. */
    agentFile: 'AGENTS.md' | 'CLAUDE.md';
    files: Record<string, SetupFileEntry>;
}
/**
 * Was die Einrichtung mit einem Eintrag tut:
 * - `create`: legt die Datei oder den Ordner an.
 * - `section`: ergänzt die vorhandene Datei um den Minimap-Abschnitt.
 * - `skip`: lässt Vorhandenes unverändert.
 * - `done`: schon von einem früheren, abgebrochenen Lauf angelegt (gleicher Inhalt).
 */
export type SetupAction = 'create' | 'section' | 'skip' | 'done';
/** Welche Art Eintrag: eine Inhaltsdatei, der Ticket-Ordner, die Workflow-Konfiguration, eine Startvorlage, `setup.json`. */
type SetupItemKind = 'content' | 'folder' | 'workflow' | 'template' | 'record';
export interface SetupPlanItem {
    path: string;
    kind: SetupItemKind;
    action: SetupAction;
    /** Bei Inhaltsdateien: aus welcher Vorlage. */
    template?: SetupTemplateId;
    source?: SetupSource;
}
/** Warum der Ticket-Ordner nicht taugt; wie beim Basisordner des Boards. */
export type SetupRootProblem = 'invalid' | 'outside' | 'unsupported' | 'not-folder' | 'unreadable';
export type SetupPlan = {
    kind: 'ready';
    root: string;
    rootLocked: boolean;
    agentFile: SetupRecord['agentFile'];
    items: SetupPlanItem[];
}
/** Der Ordner ist schon eingerichtet (es gibt `.minimap/setup.json`). */
 | {
    kind: 'configured';
    newer: boolean;
} | {
    kind: 'invalid';
    problem: SetupRootProblem;
};
/** Warum ein Schritt scheiterte: Verweis nach draußen, inzwischen geändert, inzwischen angelegt, sonst ein Fehler des Systems. */
export type SetupFailure = 'outside' | 'changed' | 'exists' | 'error';
export type SetupResult = {
    kind: 'done';
    created: string[];
    /** Die erste Nachricht der Einrichtungs-Session (Vorlage `init-session`, Platzhalter eingesetzt). */ initPrompt: string;
    /** Das Ticket „Einrichtung prüfen“, wenn es zu dieser Einrichtung gehört; die Einrichtungs-Session hängt daran. */ ticket?: string | undefined;
} | {
    kind: 'configured';
    newer: boolean;
} | {
    kind: 'invalid';
    problem: SetupRootProblem;
}
/**
 * Ein Schritt schlug fehl. `created`: was schon angelegt ist. Es gibt keine
 * `setup.json`. Bei `error` entweder `fileReason`, der Grund des Datei-Ports
 * (die Oberfläche übersetzt ihn), oder `message`, der Text eines unerwarteten
 * Fehlers (steht auch im Protokoll).
 */
 | {
    kind: 'failed';
    path: string;
    reason: SetupFailure;
    fileReason?: FileReason | undefined;
    message?: string | undefined;
    created: string[];
};
/** Für den Hinweis: Ist der Ordner eingerichtet, und hat der Nutzer den Hinweis für ihn ausgeblendet? */
export interface SetupStatus {
    configured: boolean;
    hintDismissed: boolean;
    /** Wurde der Dialog für den Ordner schon einmal von selbst geöffnet (setup-onboarding/02)? */
    offered: boolean;
}
/** Die Kennzeichen des Minimap-Abschnitts in einer vorhandenen Agenten-Datei. */
export declare const SECTION_START = "<!-- minimap:start -->";
export declare const SECTION_END = "<!-- minimap:end -->";
export {};
