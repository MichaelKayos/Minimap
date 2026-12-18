// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die Sicherheitsgurte der API v1 (erweiterungen/09, Q6): Sie halten ehrliche Erweiterungen von den Invarianten der
 * App fern, sie sind **kein Sicherheitsrand**. Ein Haupt-Teil mit Node oder ein Renderer-Teil mit `window.minimap`
 * kann sie umgehen; Schutz vor fremdem Code geben die Vertrauensfrage (Q7) und der abgesicherte Start (Q23).
 *
 * Geprüft wird auf beiden Seiten: im Client der API (`./client.ts`), bevor etwas hinausgeht, und in der Route des
 * Kerns (`src/main/ipc/routes/extension-api.ts`), bevor der Port schreibt.
 *
 * Gesperrt sind die Dateien, die Claude Code als Konfiguration oder Gedächtnis liest (Doku von Claude Code, Research
 * FU-02): jeder Ordner `.claude/` (Einstellungen, Agenten, Befehle, Skills, Hooks, in jeder Tiefe, weil Claude Code
 * auch verschachtelte `.claude/skills` findet), `.claude-plugin/` (Plugin-Marktplätze im Repository), `.mcp.json`
 * (MCP-Server des Projekts), `CLAUDE.md` in jeder Tiefe und `CLAUDE.local.md`. Dazu, was nur der Kern schreibt:
 * die Erweiterungen eines Ordners (`.minimap/extensions/`, ihr Inhalt trägt den Hash der Vertrauensfrage) und ihre
 * Einstellungen je Ordner (`.minimap/extension-settings/`, Q18). Der Vergleich ignoriert Groß- und Kleinschreibung,
 * weil macOS und Windows es auch tun.
 *
 * Hier zählt nur der Text des Eintrags (mit `..` und `.` aufgelöst). Links folgt erst der Kern: Die Route prüft
 * dieselbe Liste noch einmal gegen das aufgelöste Ziel (`blockedTarget` in `src/main/ipc/routes/extension-api.ts`).
 */
/** Verweigert die API das Schreiben dieses Eintrags (relativ zur Umgebung)? */
export declare function blockedWrite(entry: string): boolean;
/** Unter welcher Bedingung `files.update` schreibt: Pflicht ist der gelesene Stand oder `'absent'` (Q6). */
export type Expectation = {
    readonly version: string;
} | 'absent';
/** Warum `files.update` nicht schreibt, bevor es die Datei anfasst. */
type UpdateGuardReason = 'expect-required' | 'blocked';
/** Der Grund, aus dem ein `update` gar nicht erst schreibt; `undefined`, wenn es schreiben darf. */
export declare function updateRefusal(entry: string, expect: Expectation | undefined): UpdateGuardReason | undefined;
/**
 * Die Befehle des App-Menüs, die `commands.run` auslösen darf: nur Ansicht und Navigation, und „Neue Session…“, das
 * den Dialog öffnet, in dem der Nutzer startet. Nicht dabei, was Erweiterungen, Vertrauen, Neustart, Diagnose,
 * Einstellungen oder Beenden betrifft, was Dateien schreibt, Ordner wechselt oder einen Prozess ohne Rückfrage startet
 * (`save`, `open-folder`, `new-session`, `new-terminal`). Alles andere ist `not-allowed`.
 */
declare const EXTENSION_COMMANDS: readonly ["new-session-dialog", "file-search", "sidebar-toggle", "git-bar-toggle", "zoom-reset", "zoom-in", "zoom-out", "go-backToGrid", "go-features", "go-explorer", "go-sessions", "go-nextNeedsYou", "go-workspace", "go-workflows", "go-studio", "go-splitRight", "go-splitDown", "go-maximize", "go-paneLeft", "go-paneRight", "go-paneUp", "go-paneDown", "key-overview"];
type ExtensionCommandId = (typeof EXTENSION_COMMANDS)[number];
/** Darf eine Erweiterung diesen Befehl des App-Menüs auslösen? */
export declare const allowedCommand: (id: string) => id is ExtensionCommandId;
export {};
