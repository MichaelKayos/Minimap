/**
 * `plugins.list` fragt den PluginService nur für das geprüfte Projekt.
 * Der Handler von `core.status` (agenten-zugriff/34): Er liest nur, was der Kern über sich weiß, und braucht kein Fenster.
 *
 * Die Stufe des Aufrufers rechnet `accessFor` aus den Einträgen des Registers. `AccessRegister.check` legte bei fehlender
 * Stufe eine Anfrage an; eine Auskunft tut das nicht. Endet der Zugriff zwischen Tor und Handler, ist die Antwort der
 * Grund. Ein Fenster (`owner`, agenten-zugriff/43) steht in keinem Eintrag; ihm nennt sie `control`, denn es darf alles.
 */
import { accessFor, type AccessQuestion, type AccessVerdict } from '../../../shared/agent-api/access'
import { AGENT_API_VERSION } from '../../../shared/agent-api/define-operation'
import type { PluginList, pluginsList } from '../../../shared/agent-api/operations/plugins'
import type { coreStatus } from '../../../shared/agent-api/operations/see-how-the-core-is'
import { hasHolder, type Caller } from '../../../shared/agent-api/caller'
import type { AbsolutePath } from '../../../shared/brands'
import { messages } from '../../../shared/i18n/current'
import { sameFolder } from '../../../shared/path-containment'
import type { RecordingControl } from '../../ports/performance-recording'
import { callerScope, type OperationHandler } from '../gate'

export interface CoreHandlerParts {
  core: {
    appVersion(): string
    /** Der fensterlose Autopilot besitzt keinen Erweiterungs-Host. */
    listPlugins(environment: AbsolutePath): Promise<PluginList> | undefined
    /** Ist ein Fenster der App offen (`AppWindows.hasOpenWindow`)? Ein minimiertes zählt, eins im Tray nicht (E261). */
    windowOpen(): boolean
    /** Jede offene Umgebung, auch ohne Fenster; der Handler nennt nur die des Aufrufers. */
    openEnvironments(): readonly AbsolutePath[]
    /** Die Einträge des Registers (`AccessRegister.current`). */
    records(): AccessQuestion['records']
    platform: AccessQuestion['platform']
    /** Die Aufzeichnung der Leistung (remote-control/361), für `recordingHandlers`. */
    recording: RecordingControl
    /** Die Uhr des Registers; nur Tests geben eine andere. */
    now?: () => number
  }
}

export function coreHandlers({ core }: CoreHandlerParts) {
  const { now = Date.now } = core
  function levelOf(caller: Caller, scope: Pick<AccessQuestion, 'pageIncluded'>): AccessVerdict {
    if (!hasHolder(caller)) return { ok: true, level: 'control' }
    const { records, platform } = core
    const { environment } = caller
    return accessFor({ ...scope, caller, environment, required: 'see', records: records(), now: now(), platform })
  }
  const status: OperationHandler<typeof coreStatus> = {
    scope: callerScope,
    async run({ caller, scope }) {
      const held = levelOf(caller, scope)
      if ('reason' in held) return { reason: held.reason }
      // Wer „Sehen“ hat, hat nie „Aus“; der Typ der Stufe weiß das nicht.
      if (held.level === 'off') return { reason: 'no-access' }
      const appVersion = core.appVersion()
      const window = core.windowOpen() ? 'open' : 'none'
      const { environment } = caller
      const environments = core
        .openEnvironments()
        .filter((path) => environment !== undefined && sameFolder(path, environment, core.platform))
      const { agentAccess, agentCli } = messages()
      const words = [agentCli.coreWindow[window], agentAccess.levels[held.level]]
      return {
        ok: true,
        value: { appVersion, apiVersion: AGENT_API_VERSION, window, access: held.level, environments },
        text: [`Minimap ${appVersion}`, `API ${AGENT_API_VERSION}`, ...words, ...environments].join(' · ')
      }
    }
  }
  const plugins: OperationHandler<typeof pluginsList> = {
    scope: callerScope,
    async run({ scope }) {
      const value = await core.listPlugins(scope.environment)
      return value ? { ok: true, value } : { reason: 'unavailable' }
    }
  }
  return { 'core.status': status, 'plugins.list': plugins } as const
}
