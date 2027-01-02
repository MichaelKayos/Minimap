import { forAgents } from '../for-agents'
import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil des Design-Studios (erweiterungen/36): Beim Start meldet es seine Quellen und seine Ablage der
 * Aufnahmen bei den Gästen des Kerns an (`./sources.ts`), baut das Werkzeug `report_result` mit den
 * Prüftab-Freigaben (`./tool.ts`) und gibt dem Fenster seine Routen (`./routes.ts`). Alles endet mit der
 * Erweiterung: Die Anmeldung schließt die Studio-Tabs, das Werkzeug schließt seine Pipe.
 *
 * - `session-tools` (nur Kern, Entscheidung 4): Ein Start aus dem Studio bekommt den Werkzeugsatz „studio“; vor dem
 *   Fortsetzen gibt `wake` einer Session mit Werkzeug ein neues Token. Ist das Studio aus, gibt es keinen Anbieter,
 *   und eine Session bekommt keinen neuen Grant.
 * - Öffnet ein Fenster einen Ordner, startet das Studio (`environmentOpened`), damit gemerkte Studio-Tabs ihre
 *   Quellen finden, bevor das Fenster sie wiederherstellt.
 * - Das Werkzeug im Prozess für Ollama bietet es dem Kern an (`localTools.offerStudio`), solange es läuft.
 * - Aufträge, die warten oder getippt werden, sind laufende Arbeit (`running`): Beenden und Abschalten fragen vorher.
 * - Die Assistenten des Studios (erweiterungen/31) nutzen es und bieten den Hash der Leitlinien ihrer Fassungen an
 *   (`ideaGuidance`); das Studio kennt sie nicht.
 */
import { messages } from '../../../../shared/i18n/current'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { designStudioWithContract } from '../../../../shared/plugins/design-studio/contract'
import type { PreviewGuests } from '../../../chat-preview'
import type { AppFiles } from '../../../host'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { CaptureStore } from '../../../ports/capture-store'
import type { ClaudeCli } from '../../../ports/claude-cli'
import type { Disposable } from '../../../ports/disposable'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { HostPlatform } from '../../../ports/host-platform'
import type { DialogHost } from '../../../ports/host-dialog'
import type { StudioToolCalls } from '../../../ports/local-tools'
import type { LocalToolHost } from '../../../ports/studio-tool'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import { activeMarking, createEcsModel, createHandoffsPending, studioSessionTools } from '../../../studio'
import type { FolderLog } from '../../../diagnostics'
import type { CoreContext } from '../core-context'
import { defineMainPlugin } from '../define'
import { createIdeaGuidance } from './guidance'
import { routeStudioAreas } from './routes'
import { browserTabsOf } from './sources'
import { createAppStudioTool } from './tool'

/** Die Ports der Erweiterung (`AppParts.pluginPorts`, design-studio/14, 24). */
interface DesignStudioPorts {
  /** Die Aufnahmen des Studios in den lokalen App-Daten (Port `CaptureStore`, design-studio/14). */
  captureStore(file: AppFiles['file']): CaptureStore
  /** Pipe und Dateien des Studio-Werkzeugs `report_result` (design-studio/24); ohne bleibt das Studio beim Dateiweg. */
  studioTool?(appFiles: AppFiles): LocalToolHost
}

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface StudioCore {
  studioInventory?: ReturnType<typeof import('../../../page/runtime-inventory').createRuntimeInventory>['read']
  ports: DesignStudioPorts
  studioProfile: StudioProfile
  appFiles: AppFiles
  files: EnvironmentFiles
  watcher: FileWatcher
  registry: WindowRegistry
  log: FolderLog
  list: Sessions
  terminals: Terminals
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'listAgents'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  system: { dialog: DialogHost }
  guests: Pick<PreviewGuests, 'register' | 'studio' | 'isChat'>
  localTools: { offerStudio(calls: StudioToolCalls): Disposable }
}

type Context = CoreContext<StudioCore, Record<never, never>, typeof designStudioWithContract>

function provide({ core: given, own }: Context) {
  const core = forAgents(given)
  const { guests, scopes } = core
  own(
    browserTabsOf({
      ...core,
      activeMarking: (root) => activeMarking(core.files, core.studioProfile, root),
      captureStore: core.ports.captureStore,
      sessions: core.list
    })
  )
  const browser = guests.studio
  const tool = own(
    createAppStudioTool({
      ...core,
      scopeOf: scopes.scopeOf,
      host: core.ports.studioTool?.(core.appFiles),
      // Sessions und Fenster für den Dev-Browser (agent-driven-interactions/61), erst bei einem Aufruf gefragt.
      windows: () => ({ sessions: core.list, registry: core.registry }),
      browser: { ...browser, checkTab: (id) => (guests.isChat(id) ? undefined : browser.checkTab(id)) }
    })
  )
  own(core.localTools.offerStudio(tool.inProcess))
  return {
    browser,
    tool,
    sessionTools: studioSessionTools(tool),
    handoffs: createHandoffsPending(),
    ecsModel: createEcsModel(core.files, core.studioProfile),
    // Die Assistenten bieten den Hash der Leitlinien ihrer Fassungen an, solange sie laufen (erweiterungen/31).
    ideaGuidance: createIdeaGuidance()
  }
}

export const designStudioMain = defineMainPlugin(designStudioWithContract, {
  fields: {
    studioInventory: true,
    ports: { captureStore: true, studioTool: true },
    studioProfile: true,
    appFiles: true,
    files: true,
    watcher: true,
    registry: true,
    log: true,
    list: true,
    terminals: true,
    platform: { id: true },
    cli: { listAgents: true },
    scopes: { scopeOf: true },
    system: { dialog: true },
    guests: { register: true, studio: true, isChat: true },
    localTools: { offerStudio: true }
  } satisfies CoreFields<StudioCore>,
  provides: provide,
  routes: (router, { core }, { provided }) =>
    routeStudioAreas(router, {
      ...forAgents(core),
      // Die Datei, die der Mensch im Dialog wählt, geht wie vorher.
      readChosen: core.files.readTextAt,
      sessions: core.list,
      platform: pathPlatformFor(core.platform.id),
      scopeOf: core.scopes.scopeOf,
      dialog: core.system.dialog,
      browser: provided.browser,
      studioTool: provided.tool,
      handoffs: provided.handoffs,
      guidanceOf: provided.ideaGuidance.of
    }),
  contributes: {
    environmentOpened: () => ({ dispose: () => undefined }),
    // Das Produktmodell für die Operationen `ecs.*` der Agenten-API (studio-ecs/33).
    ecsModel: ({ provided }) => provided.ecsModel,
    // Aufträge, die warten oder getippt werden: Beenden und Abschalten fragen vorher (`runningWorkOf`).
    running: ({ provided }, root) => provided.handoffs.running(root),
    closing: (_own, count) => messages().studio.handoff.closing(count)
  },
  capabilities: {
    'session-tools': ({ provided }) => provided.sessionTools
  }
})
