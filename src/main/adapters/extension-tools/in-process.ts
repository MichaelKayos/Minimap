/**
 * Der Werkzeugsatz „extensions“ im Prozess (ollama-integration/10, G12): für die Schleife von Ollama dieselben
 * Werkzeuge mit denselben Gurten wie am MCP-Endpunkt (`./toolset.ts`), ohne MCP-Client. Statt `X-Minimap-Folder`
 * zählt der Arbeitsordner der Session: Er muss in einer offenen Umgebung liegen (`openFolderOf`), und der Ordner der
 * einen Erweiterung dieser Umgebung muss in ihm liegen. So gibt ein Werkzeug nie mehr Rechte, als die Session schon
 * hat (G28): Eine Erweiterung in den Nutzerdaten oder außerhalb des Worktrees bleibt ihr verschlossen
 * (`not-granted`). Geprüft wird bei jedem Aufruf neu.
 */
import { realpath } from 'node:fs/promises'
import type { AbsolutePath } from '../../../shared/brands'
import type { ExtensionToolsHttpParts } from '../../ports/mcp-endpoint'
import type { ExtensionToolCalls } from '../../ports/local-tools'
import { openFolderOf } from '../mcp-http/open-folder'
import { extensionFolder, inside } from './folder'
import type { RunBuild } from './offline'
import { callExtensionTool, type AskApp } from './toolset'

interface InProcessOptions extends ExtensionToolsHttpParts {
  /** Nur im Test ersetzt. */
  run?: RunBuild
}

export function extensionToolsInProcess(options: InProcessOptions): ExtensionToolCalls {
  /** Die eine Erweiterung, wenn die Session `folder` sie erreichen darf; sonst `undefined`. */
  async function reachable(folder: AbsolutePath): Promise<{ folder: string; ask: AskApp } | undefined> {
    const opened = await openFolderOf(folder, options.environments(), options.platform)
    if (!opened) return undefined
    const target = options.target(opened.environment)
    if ('reason' in target) return undefined
    const resolved = await extensionFolder(target.folder)
    const own = await realpath(folder).catch(() => undefined)
    if ('reason' in resolved || own === undefined) return undefined
    if (own !== resolved.folder && !inside(own, resolved.folder)) return undefined
    return { folder: resolved.folder, ask: target.ask }
  }

  return {
    available: async (folder) => (await reachable(folder).catch(() => undefined)) !== undefined,
    async call(folder, tool, input) {
      const found = await reachable(folder).catch(() => undefined)
      if (!found) return { reason: 'not-granted' }
      return callExtensionTool(tool, input, {
        place: async () => ({ folder: found.folder }),
        template: options.template,
        ask: found.ask,
        run: options.run
      }).catch(() => ({ reason: 'failed' }) as const)
    }
  }
}
