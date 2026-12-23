/**
 * Das Studio-Werkzeug als Anbieter von `session-tools` (erweiterungen/36, Entscheidung 4): Ein Start aus dem Studio
 * bekommt den Werkzeugsatz „studio“ (design-studio/24), jeder andere keinen. `bind` und `cancel` finden den offenen
 * Start an seiner Datei (`config`), `wake` gibt einer Session mit Werkzeug vor dem Fortsetzen ein neues Token.
 * Angeboten vom Haupt-Teil der Kern-Erweiterung `design-studio` (`src/main/ipc/plugins/design-studio/`).
 */
import type { ImplOf } from '../../shared/capabilities'
import { STUDIO_ALLOWED_TOOLS, STUDIO_TOOLS_SERVER } from '../../shared/studio/studio-tool'
import type { StudioTool } from './tool'

type OpenStart = NonNullable<Awaited<ReturnType<StudioTool['start']>>>

export function studioSessionTools(tool: Pick<StudioTool, 'start' | 'wake'>): ImplOf<'session-tools', 'main'> {
  // Je offenem Start seine Datei; nach `bind` oder `cancel` fällt er heraus.
  const open = new Map<string, OpenStart>()
  const take = (config: string) => {
    const one = open.get(config)
    open.delete(config)
    return one
  }
  return {
    async start({ environment, root, start }) {
      if (!start.studio) return { value: undefined }
      const made = await tool.start(environment, root)
      if (!made) return { value: undefined }
      open.set(made.config, made)
      return { value: { server: STUDIO_TOOLS_SERVER, config: made.config, allowedTools: [...STUDIO_ALLOWED_TOOLS] } }
    },
    async bind({ config, sessionId }) {
      take(config)?.bind(sessionId)
      return { value: undefined }
    },
    async cancel({ config }) {
      take(config)?.cancel()
      return { value: undefined }
    },
    async wake({ sessionId }) {
      await tool.wake(sessionId)
      return { value: undefined }
    }
  }
}
