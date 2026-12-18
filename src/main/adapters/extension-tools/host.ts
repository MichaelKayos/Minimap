/**
 * Adapter „Werkzeuge für Erweiterungen“ (erweiterungen/17, Architektur §10): Pipe und Dateien wie beim Server
 * „studio“ (`../studio-tool/host.ts`, Port `StudioToolHost`), mit dem eigenen Skript des MCP-Prozesses „extensions“
 * und der Vorlage aus `packages/extension-api/template` in seiner Umgebung. Die Dateien für `--mcp-config` und die
 * der Grants liegen unter den Nutzerdaten, nie im Repository. Der Prozess ist das Programm der App mit dem
 * Startschalter `--minimap-mcp-server=extensions` (Spec-Review P1-9), auch im ausgelieferten Paket.
 */
import { EXTENSION_TEMPLATE_VARIABLE } from '../../../shared/extension-tools/tools'
import type { StudioToolHost } from '../../ports/studio-tool'
import { pipeToolHost, type HostOptions } from '../studio-tool/host'

export function extensionToolsHost(options: HostOptions & { template: string }): StudioToolHost {
  return pipeToolHost(options, {
    kind: 'extensions',
    prefix: 'minimap-extensions',
    env: { [EXTENSION_TEMPLATE_VARIABLE]: options.template }
  })
}
