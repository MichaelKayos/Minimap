/**
 * Das Studio-Werkzeug `report_result` im Zusammenbau (design-studio/24): Gateway
 * und Dateien aus `src/main/studio/tool.ts` mit dem Port aus den Teilen der App,
 * den Wörtern der Auftragsdatei in beiden Sprachen und der PID einer Session
 * aus `claude agents`. Dazu die Prüftab-Freigaben (design-studio/20): Die
 * Schritte laufen im Prüftab des Browser-Studios, das Ende eines Fensters
 * beendet seine Freigabe, nicht die Identität der Session (S10).
 */
import type { SessionId } from '../../shared/brands'
import { LANGUAGES, messagesFor } from '../../shared/i18n'
import { messages } from '../../shared/i18n/current'
import { pathPlatformFor } from '../../shared/path-containment'
import type { AppData } from '../ports/app-data'
import type { ClaudeCli } from '../ports/claude-cli'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { StudioToolHost } from '../ports/studio-tool'
import type { BrowserStudio } from '../browser'
import type { ConnectionScope } from '../page/connection-scope'
import type { Connection } from '../ports/connection'
import { createCheckApprovals, createStudioTool, type CheckApprovals, type StudioTool } from '../studio'

interface StudioToolSources {
  host: StudioToolHost | undefined
  appData: AppData
  files: EnvironmentFiles
  platform: { id: string }
  cli: Pick<ClaudeCli, 'listAgents'>
  log: Pick<Logger, 'error'>
  browser: Pick<BrowserStudio, 'checkTab' | 'runCheck' | 'onHostEvent'>
  scopeOf(page: Pick<Connection, 'id' | 'isClosed'>): ConnectionScope
}

/** Das Werkzeug mit den Prüftab-Freigaben der Fenster. */
type AppStudioTool = StudioTool & { checks: CheckApprovals }

/** Die PID laut `claude agents`; eine Zahl nur, wenn die Liste sie nennt. */
async function pidOf(cli: StudioToolSources['cli'], session: SessionId): Promise<number | undefined> {
  const listed = (await cli.listAgents()).find(({ sessionId }) => sessionId === session)
  return typeof listed?.pid === 'number' ? listed.pid : undefined
}

export function createAppStudioTool(sources: StudioToolSources): AppStudioTool {
  const { host, appData, files, platform, cli, log, browser } = sources
  const tool: StudioTool = createStudioTool({
    host,
    appData,
    files,
    platform: pathPlatformFor(platform.id),
    pidOf: (session) => pidOf(cli, session),
    words: () => ({
      write: messages().studio.handoff.document,
      known: LANGUAGES.map((language) => messagesFor(language).studio.handoff.document)
    }),
    log,
    // Erst bei einem Aufruf gefragt: `checks` steht dann.
    check: (grant, name, input) => checks.check(grant, name, input),
    approvalEnded: (grant) => checks.ended(grant)
  })
  const checks = createCheckApprovals({
    tool,
    checkTab: (tabId) => browser.checkTab(tabId),
    run: (tabId, root, name, input, allowed) => browser.runCheck(tabId, root, name, input as never, allowed),
    onHostEvent: (listener) => browser.onHostEvent(listener),
    onScopeEnd: (owner, done) => {
      const scope = sources.scopeOf(owner)
      scope.own({ dispose: done })
    }
  })
  return {
    ...tool,
    checks,
    dispose() {
      checks.dispose()
      tool.dispose()
    }
  }
}
