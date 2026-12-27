import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der Erweiterungs-Entwicklung (erweiterungen/32): Er baut den Entwicklermodus (`./development.ts`) und das
 * Gateway der Werkzeuge „extensions“ (`./tools-gateway.ts`) aus Teilen des Kerns und gibt dem Fenster seine Routen.
 *
 * - `trust-exemption` (nur Kern, Entscheidung 4): die Ausnahme von der Vertrauensfrage. Ist der Teil aus, gibt es
 *   keinen Anbieter, und der Lader fragt für jeden Ordner wieder (`exemptOf`); den Wechsel meldet das Register
 *   (`onChange`), ohne Neustart.
 * - `session-tools` (nur Kern, Entscheidung 7): Eine Session, die eine Erweiterung baut (und nicht aus dem Studio
 *   kommt), bekommt den Werkzeugsatz „extensions“. Ohne den Teil bekommt keine Session ihn.
 * - Öffnet ein Fenster einen Ordner, bekommen dessen Grants die Pipe dieses Laufs (`environmentOpened`, `resume`).
 *
 * Grenze: Der MCP-Prozess „extensions“, seine Adapter und die Regeln der Antworten (`../extension-tool-answers.ts`)
 * bleiben Kern; ohne Anbieter von `trust-exemption` antworten sie auf `reload` und `status` mit `switched-off`.
 */
import { EXTENSION_ALLOWED_TOOLS, EXTENSION_TOOLS_SERVER } from '../../../../shared/extension-tools/tools'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { extensionDevelopmentWithContract } from '../../../../shared/plugins/extension-development/contract'
import type { ExtensionProfile } from '../../../ports/extension-profile'
import type { AppFiles } from '../../../host'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { HostPlatform } from '../../../ports/host-platform'
import type { DialogHost } from '../../../ports/host-dialog'
import type { LocalToolHost } from '../../../ports/studio-tool'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { HostRoutes } from '../../routes/user-extensions'
import type { CoreContext } from '../core-context'
import { defineMainPlugin } from '../define'
import type { ExtensionToolAnswers } from '../extension-tool-answers'
import type { UserExtensions } from '../user-extensions'
import { createExtensionDevelopment, type ExtensionDevelopment } from './development'
import { routeExtensionDevelopment } from './routes'
import { createToolsGateway, type ToolsGateway } from './tools-gateway'

/** Der Port der Erweiterung (`AppParts.pluginPorts`): Pipe und Dateien der Werkzeuge „extensions“ (erweiterungen/17). */
interface ExtensionDevelopmentPorts {
  extensionTools?(appFiles: Pick<AppFiles, 'file' | 'info' | 'bundled'>): LocalToolHost
}

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface DevelopmentCore {
  ports: ExtensionDevelopmentPorts
  extensionProfile: ExtensionProfile
  appFiles: Pick<AppFiles, 'file' | 'info' | 'bundled'>
  files: Pick<EnvironmentFiles, 'readText'>
  platform: Pick<HostPlatform, 'id'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  system: { dialog: Pick<DialogHost, 'chooseFolder'> }
  userExtensions: Pick<UserExtensions, 'exemptionChanged'>
  extensionHost: Pick<HostRoutes, 'refresh'>
  /** Die Regeln der Antworten der Werkzeuge „extensions“ im Kern (`../extension-tool-answers.ts`). */
  extensionToolAnswers: Pick<ExtensionToolAnswers, 'answer' | 'folderOf' | 'keyOf'>
  /** Ob die App gerade endet (`quitFlow`): Dann bleiben die Dateien der Grants beim Abbau. */
  quitting(): boolean
}

interface Provided {
  readonly development: ExtensionDevelopment
  readonly tools: ToolsGateway
}

type Context = CoreContext<DevelopmentCore, Record<never, never>, typeof extensionDevelopmentWithContract>

export const extensionDevelopmentMain = defineMainPlugin(extensionDevelopmentWithContract, {
  fields: {
    ports: { extensionTools: true },
    extensionProfile: true,
    appFiles: { file: true, info: true, bundled: true },
    files: { readText: true },
    platform: { id: true },
    registry: { environmentOf: true },
    system: { dialog: { chooseFolder: true } },
    userExtensions: { exemptionChanged: true },
    extensionHost: { refresh: true },
    extensionToolAnswers: { answer: true, folderOf: true, keyOf: true },
    quitting: true
  } satisfies CoreFields<DevelopmentCore>,
  provides: ({ core, closes }: Context): Provided => ({
    development: createExtensionDevelopment({
      data: core.extensionProfile,
      files: core.files,
      userFolder: core.appFiles.file('extensions'),
      platform: pathPlatformFor(core.platform.id)
    }),
    tools: closes(
      createToolsGateway({
        host: core.ports.extensionTools?.(core.appFiles),
        extensionProfile: core.extensionProfile,
        answers: core.extensionToolAnswers,
        quitting: () => core.quitting()
      })
    )
  }),
  routes: (router, { core }, { provided }) => ({
    extensionDevelopment: routeExtensionDevelopment(
      router,
      provided.development,
      core.registry,
      core.system.dialog,
      () => {
        // Der neue Ordner gilt sofort; die Fenster lesen die Liste danach neu (`changed` im Store).
        core.userExtensions.exemptionChanged()
        void core.extensionHost.refresh()
      }
    )
  }),
  contributes: {
    environmentOpened({ provided }, root) {
      void provided.tools.resume(root)
      return { dispose: () => undefined }
    }
  },
  capabilities: {
    'trust-exemption': ({ provided }) => ({
      covers: ({ id, environment }) => ({ value: provided.development.coversExtension(id, environment) }),
      folder: () => ({ value: provided.development.folder() })
    }),
    'session-tools': ({ provided }) => ({
      // Nur eine Session, die eine Erweiterung baut, nie zusammen mit dem Studio (erweiterungen/17).
      async start({ environment, start }) {
        if (start.studio || !start.extension) return { value: undefined }
        const made = await provided.tools.start(environment, start.extension)
        const tools = { server: EXTENSION_TOOLS_SERVER, allowedTools: [...EXTENSION_ALLOWED_TOOLS] }
        return { value: made && { ...tools, config: made.config } }
      },
      // Der Grant hängt an der Erweiterung, nicht an der Session: Binden, Abbrechen und Wecken ändern nichts.
      bind: async () => ({ value: undefined }),
      cancel: async () => ({ value: undefined }),
      wake: async () => ({ value: undefined })
    })
  }
})
