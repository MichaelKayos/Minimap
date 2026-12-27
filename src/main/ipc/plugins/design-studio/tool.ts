/**
 * Das Studio-Werkzeug `report_result` im Zusammenbau (design-studio/24): Gateway
 * und Dateien aus `src/main/studio/tool.ts` mit dem Port aus den Teilen der App,
 * den Wörtern der Auftragsdatei in beiden Sprachen und der PID einer Session
 * aus `claude agents`. Dazu die Prüftab-Freigaben (design-studio/20): Die
 * Schritte laufen im Prüftab des Browser-Studios, das Ende eines Fensters
 * beendet seine Freigabe, nicht die Identität der Session (S10). Dazu der Dev-Browser
 * (agent-driven-interactions/61): Ziel aus dem Register, Ansicht im Fenster der Umgebung. Dazu Hinweise und neue
 * Fassungen (agent-driven-interactions/63): gesendete Rückmeldungen aus Journal und Notizen, `dev_refresh` über das
 * Neuladen des Prüftabs, die neue Fassung an sein Fenster und das Ende einer Bindung an die Fenster der Umgebung.
 */
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import type { Session } from '../../../../shared/session'
import { LANGUAGES, messagesFor } from '../../../../shared/i18n'
import { messages } from '../../../../shared/i18n/current'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { ClaudeCli } from '../../../ports/claude-cli'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Logger } from '../../../ports/logger'
import type { LocalToolHost } from '../../../ports/studio-tool'
import type { GuestTabs } from '../../../chat-preview'
import type { ConnectionScope } from '../../../page/connection-scope'
import type { Connection } from '../../../ports/connection'
import type { WindowRegistry } from '../../../ports/window-registry'
import { studioDev } from '../../../../shared/contract/studio-dev'
import { publish } from '../../../page/publish'
import {
  createCheckApprovals,
  createDevFeedback,
  createDevVersions,
  createNotesReader,
  sourceStamp,
  createDevBrowser,
  createDevViews,
  createStudioSources,
  createStudioTool,
  type CheckApprovals,
  type DevViews,
  type StudioSources,
  type StudioTool
} from '../../../studio'

interface StudioToolSources {
  host: LocalToolHost | undefined
  studioProfile: StudioProfile
  files: EnvironmentFiles
  platform: { id: string }
  cli: Pick<ClaudeCli, 'listAgents'>
  log: Pick<Logger, 'error'>
  browser: Pick<GuestTabs, 'checkTab' | 'closeTab' | 'runCheck' | 'onHostEvent' | 'navigate' | 'discardCapture'>
  scopeOf(page: Pick<Connection, 'id' | 'isClosed'>): ConnectionScope
  /** Sessions und Fenster entstehen nach dem Studio; erst bei einem Aufruf gefragt. */
  windows?: () => {
    sessions: { environmentSessions(environment: AbsolutePath): Promise<Pick<Session, 'id' | 'replaces'>[]> }
    registry: Pick<WindowRegistry, 'environmentPages' | 'focusedPage'>
  }
}

/** Das Werkzeug mit den Prüftab-Freigaben und den Ansichten des Dev-Browsers der Fenster. */
type AppStudioTool = StudioTool & { checks: CheckApprovals; devViews: DevViews; devSources: DevSources }
type DevSources = Pick<StudioSources, 'sessionTarget'>

/** Die PID laut `claude agents`; eine Zahl nur, wenn die Liste sie nennt. */
async function pidOf(cli: StudioToolSources['cli'], session: SessionId): Promise<number | undefined> {
  const listed = (await cli.listAgents()).find(({ sessionId }) => sessionId === session)
  return typeof listed?.pid === 'number' ? listed.pid : undefined
}

export function createAppStudioTool(sources: StudioToolSources): AppStudioTool {
  const { host, studioProfile, files, platform, cli, log, browser } = sources
  const pathPlatform = pathPlatformFor(platform.id)
  const devSources = createStudioSources({
    files,
    assignments: studioProfile.assignments,
    sessionsOf: async (environment) => (await sources.windows?.().sessions.environmentSessions(environment)) ?? []
  })
  const pagesOf = (environment: AbsolutePath) =>
    (sources.windows?.().registry.environmentPages() ?? [])
      .filter((one) => sameFolder(one.environment.path, environment, pathPlatform))
      .map(({ page }) => page)
  const versions = createDevVersions()
  const notes = createNotesReader({ files })
  const feedback = createDevFeedback({
    journal: studioProfile.journal,
    notes: async (environment) => (await notes.read(environment)).notes,
    versions
  })
  const devViews = createDevViews({
    pagesOf,
    focused: () => sources.windows?.().registry.focusedPage()?.pageId,
    // Erst bei einer späten Antwort gefragt: `dev` steht dann.
    bound: (view) => dev.holds(view)
  })
  const tool: StudioTool = createStudioTool({
    host,
    studioProfile,
    files,
    platform: pathPlatform,
    pidOf: (session) => pidOf(cli, session),
    words: () => ({
      write: messages().studio.handoff.document,
      known: LANGUAGES.map((language) => messagesFor(language).studio.handoff.document)
    }),
    log,
    // Erst bei einem Aufruf gefragt: `checks` steht dann.
    check: (grant, name, input, serial) => checks.check(grant, name, input, serial),
    approvalEnded: (grant) => checks.ended(grant),
    dev: (grant, name, input) => dev.call(grant, name, input),
    connectionEnded: (grant) => dev.ended(grant),
    // Erst bei einem Aufruf gefragt: `dev` steht dann.
    checkedVersion: (grantId, prototype) => dev.checkedVersion(grantId, prototype)
  })
  const dev = createDevBrowser({
    sources: devSources,
    show: devViews.show,
    approvals: tool.approvals,
    // Erst beim Schließen gefragt: `checks` steht dann.
    closeCheck: (grantId) => checks.close(grantId),
    feedback,
    versions,
    released: (environment, prototypeId, view) => {
      for (const page of pagesOf(environment))
        if (!page.isClosed()) publish(page, studioDev.released, { view, prototypeId })
    }
  })
  const checks = createCheckApprovals({
    tool,
    checkTab: (tabId) => browser.checkTab(tabId),
    closeTab: (owner, tabId) => browser.closeTab(owner, tabId),
    run: (tabId, root, name, input, allowed) => browser.runCheck(tabId, root, name, input as never, allowed),
    onHostEvent: (listener) => browser.onHostEvent(listener),
    versions,
    refresh: {
      stamp: (tab) => sourceStamp(files, tab),
      async reload(tab, allowed) {
        const view = browser.checkTab(tab.tabId)
        if (!view || !allowed()) return false
        const loaded = await browser.navigate(view.owner, tab.tabId, { kind: 'reload' })
        return !('reason' in loaded)
      }
    },
    announce: (owner, change) => publish(owner, studioDev.version, change),
    discard: (root, captureId) => browser.discardCapture(root, captureId),
    onScopeEnd: (owner, done) => {
      const scope = sources.scopeOf(owner)
      scope.own({ dispose: done })
    }
  })
  return {
    ...tool,
    checks,
    devViews,
    devSources,
    dispose() {
      checks.dispose()
      tool.dispose()
    }
  }
}
