/**
 * Die Zeile „Claude Code (Hintergrunddienst)“ im Systemmonitor (systemmonitor/03,
 * Spec Q31): nach bestem Bemühen, nur aus der Prozessliste des Systems. Minimap
 * ruft dafür keinen Befehl von Claude Code auf und ändert nichts an ihm.
 *
 * Erkennung je System:
 * - macOS und Linux: die Liste von `ps` (Port `SystemProcesses`), dieselbe
 *   Abfrage, aus der `tree()` die Prozesse der Terminals nennt (terminal/74);
 *   je Takt also kein zweites `ps`. Ein Prozess heißt `claude`, wenn sein
 *   Programm so heißt (`isClaudeCommand`). Er gehört zu Minimap, wenn er selbst
 *   oder ein Vorfahr über die Elternkette ein Prozess von Electron ist oder in
 *   einem Terminal läuft; so zählen `claude attach`, ein direkter Agent und was
 *   Minimap selbst startet nie mit. Der Hintergrunddienst (`claude --bg`) löst
 *   sich vom Terminal, das ihn startete, und hängt danach am System; er und
 *   seine Sessions zählen.
 * - Windows: keine Prozessliste. Ohne Elternkette lässt sich ein `claude.exe`
 *   in einem Terminal von Minimap nicht verlässlich vom Dienst trennen, und
 *   alle 2 s eine PowerShell zu starten wäre nicht ruhig; die Zeile heißt dort
 *   „nicht verfügbar“.
 *
 * Gezählt werden nur Prozesse namens `claude`, nicht ihre Kinder (Werkzeuge
 * einer Session); darum „etwa“. Es gibt keine Aufschlüsselung je Session.
 */
import type { SystemProcess } from '../ports/system-processes'
import type { ClaudeCodeEstimate } from '../../shared/system-monitor/snapshot'

/** Programme, die ein Skript ausführen: Dann zählt das Skript als Name. */
const RUNTIMES: readonly string[] = ['node', 'bun']

/** Der Name ohne Ordner und ohne `.exe`. */
function baseName(path: string): string {
  return (path.split(/[\\/]/).at(-1) ?? '').replace(/\.exe$/i, '')
}

/** Ein Programm von Claude Code: `claude`, das Paket von npm oder eine Version des Installers. */
function isClaudeProgram(path: string): boolean {
  return (
    baseName(path) === 'claude' ||
    /[\\/]@anthropic-ai[\\/]claude-code[\\/]/.test(path) ||
    /[\\/]claude[\\/]versions[\\/]\d+\.\d+\.\d+[^\\/]*$/.test(path)
  )
}

/**
 * Ob eine Befehlszeile aus `ps` Claude Code ist: das Programm selbst (klein
 * geschrieben, wie Claude Code es setzt; die Desktop-App „Claude“ zählt nicht)
 * oder `node`/`bun` mit einem solchen Skript. Ein Pfad mit Leerzeichen bleibt
 * unerkannt.
 */
export function isClaudeCommand(command: string): boolean {
  const [program = '', ...rest] = command.trim().split(/\s+/)
  if (isClaudeProgram(program)) return true
  if (!RUNTIMES.includes(baseName(program))) return false
  const script = rest.find((word) => !word.startsWith('-'))
  return script !== undefined && isClaudeProgram(script)
}

/** Ob `pid` oder ein Vorfahr zu Minimap gehört; ein Kreis in der Elternkette endet die Suche. */
function belongsTo(minimap: ReadonlySet<number>, parents: ReadonlyMap<number, number>, pid: number): boolean {
  const seen = new Set<number>()
  for (let at: number | undefined = pid; at !== undefined && !seen.has(at); at = parents.get(at)) {
    if (minimap.has(at)) return true
    seen.add(at)
  }
  return false
}

/**
 * Die Schätzung aus der Prozessliste des Systems. `minimap`: die PIDs der
 * Prozesse von Electron und der Prozesse in den Terminals. Ohne Liste: nicht
 * verfügbar.
 */
export function claudeCodeEstimate(
  processes: readonly SystemProcess[] | undefined,
  minimap: ReadonlySet<number>
): ClaudeCodeEstimate {
  if (!processes) return { state: 'unavailable' }
  const parents = new Map(processes.map(({ pid, ppid }) => [pid, ppid]))
  const found = processes.filter(({ pid, command }) => isClaudeCommand(command) && !belongsTo(minimap, parents, pid))
  if (!found.length) return { state: 'none' }
  return {
    state: 'found',
    processes: found.length,
    cpuPercent: found.reduce((sum, { cpu = 0 }) => sum + cpu, 0),
    memoryBytes: found.reduce((sum, { memory = 0 }) => sum + memory, 0)
  }
}
