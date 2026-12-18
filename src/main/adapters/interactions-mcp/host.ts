/**
 * Adapter für den MCP-Server `minimap-interactions` (agent-driven-interactions/02):
 * dieselbe Pipe und dieselben Konfigurationsdateien wie das Studio
 * (`pipeToolHost` in `../studio-tool/host.ts`), mit eigenem Präfix und
 * nebeneinander laufenden Aufrufen, damit ein Warten weder andere Aufrufe noch
 * den Abbruch aufhält. Der Prozess ist das Programm der App mit dem Startschalter
 * `--minimap-mcp-server=interactions` (Spec-Review P1-9), auch im ausgelieferten Paket.
 */
import type { LocalToolHost } from '../../ports/studio-tool'
import { pipeToolHost, type HostOptions } from '../studio-tool/host'

export function interactionsToolHost(options: HostOptions): LocalToolHost {
  return pipeToolHost(options, { kind: 'interactions', prefix: 'minimap-interactions', ordered: false })
}
