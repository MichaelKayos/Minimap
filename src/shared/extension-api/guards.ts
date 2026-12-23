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

import * as v from 'valibot'
import type { CORE_PLUGIN_RIBBON_AREAS } from '../core-ribbon-areas'
import type { RunnableCommandId } from '../app-menu-commands'

/** Ordnernamen, unter denen nichts geschrieben wird, in jeder Tiefe. */
const BLOCKED_FOLDERS: readonly string[] = ['.claude', '.claude-plugin']

/** Dateinamen, die nicht geschrieben werden, in jeder Tiefe. */
const BLOCKED_FILES: readonly string[] = ['claude.md', 'claude.local.md', '.mcp.json']

/** Ordner unter der Wurzel der Umgebung, in die nur der Kern schreibt. */
const CORE_FOLDERS: readonly (readonly string[])[] = [
  ['.minimap', 'extensions'],
  ['.minimap', 'extension-settings']
]

/**
 * Die Glieder eines Eintrags, klein und aufgelöst: `\` gilt wie `/`, `.` fällt weg, `..` nimmt das Glied davor
 * weg (über die Wurzel hinaus nichts; einen solchen Eintrag weist der Port als `outside` ab). So zählt
 * `x/../.minimap/extensions/y` wie `.minimap/extensions/y`.
 */
function partsOf(entry: string): string[] {
  const parts: string[] = []
  for (const part of entry.toLowerCase().split(/[/\\]/)) {
    if (part === '..') parts.pop()
    else if (part !== '' && part !== '.') parts.push(part)
  }
  return parts
}

/** Verweigert die API das Schreiben dieses Eintrags (relativ zur Umgebung)? */
export function blockedWrite(entry: string): boolean {
  const parts = partsOf(entry)
  const name = parts.at(-1) ?? ''
  if (BLOCKED_FILES.includes(name)) return true
  if (parts.slice(0, -1).some((part) => BLOCKED_FOLDERS.includes(part))) return true
  return CORE_FOLDERS.some((folder) => folder.every((part, index) => parts[index] === part))
}

/** Unter welcher Bedingung `files.update` schreibt: Pflicht ist der gelesene Stand oder `'absent'` (Q6). */
export type Expectation = { readonly version: string } | 'absent'

/** Warum `files.update` nicht schreibt, bevor es die Datei anfasst. */
type UpdateGuardReason = 'expect-required' | 'blocked'

/** Die Bedingung, von außen gelesen: `'absent'` oder ein nicht leerer Stand. */
const expectationSchema = v.union([v.literal('absent'), v.object({ version: v.pipe(v.string(), v.nonEmpty()) })])

/** Der Grund, aus dem ein `update` gar nicht erst schreibt; `undefined`, wenn es schreiben darf. */
export function updateRefusal(entry: string, expect: Expectation | undefined): UpdateGuardReason | undefined {
  if (!v.is(expectationSchema, expect)) return 'expect-required'
  return blockedWrite(entry) ? 'blocked' : undefined
}

type OptionalNavigation = `go-${(typeof CORE_PLUGIN_RIBBON_AREAS)[number]}`
/**
 * Die Befehle des App-Menüs, die `commands.run` auslösen darf: nur Ansicht und Navigation, und „Neue Session…“, das
 * den Dialog öffnet, in dem der Nutzer startet. Nicht dabei, was Erweiterungen, Vertrauen, Neustart, Diagnose,
 * Einstellungen oder Beenden betrifft, was Dateien schreibt, Ordner wechselt oder einen Prozess ohne Rückfrage startet
 * (`save`, `open-folder`, `new-session`, `new-terminal`). Alles andere ist `not-allowed`.
 */
const EXTENSION_COMMANDS = [
  'new-session-dialog',
  'file-search',
  'sidebar-toggle',
  'git-bar-toggle',
  'zoom-reset',
  'zoom-in',
  'zoom-out',
  'go-backToGrid',
  'go-features',
  'go-explorer',
  'go-sessions',
  'go-nextNeedsYou',
  'go-workspace',
  'go-workflows',
  'go-studio',
  'go-splitRight',
  'go-splitDown',
  'go-maximize',
  'go-paneLeft',
  'go-paneRight',
  'go-paneUp',
  'go-paneDown',
  'key-overview'
] as const satisfies readonly (RunnableCommandId | OptionalNavigation)[]

type ExtensionCommandId = (typeof EXTENSION_COMMANDS)[number]

/** Darf eine Erweiterung diesen Befehl des App-Menüs auslösen? */
export const allowedCommand = (id: string): id is ExtensionCommandId =>
  (EXTENSION_COMMANDS as readonly string[]).includes(id)
