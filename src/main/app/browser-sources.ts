import type { AbsolutePath } from '../../shared/brands'
import type { Session } from '../../shared/session'
import { type createBrowserStudio, createSourceResolver, previewGuests } from '../browser'
import type { AppData } from '../ports/app-data'
import type { AppFiles } from '../host'
import type { BrowserHost } from '../ports/browser-host'
import type { CaptureStore } from '../ports/capture-store'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Connection } from '../ports/connection'
import { createStudioAssignments, createStudioSources } from '../studio'

type StudioDependencies = Parameters<typeof createBrowserStudio>[0]

interface BrowserStudioParts extends Pick<StudioDependencies, 'scopeOf' | 'log' | 'watcher'> {
  parts: {
    browserHost(log: StudioDependencies['log'], consoleLine?: (tabId: string, line: string) => void): BrowserHost
    captureStore(file: AppFiles['file']): CaptureStore
  }
  appFiles: Pick<AppFiles, 'file'>
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  appData: AppData
}

/** Was erst nach dem Studio entsteht und darum erst beim Öffnen eines Tabs gefragt wird. */
interface Later {
  sessions: {
    environmentSessions(
      environment: AbsolutePath
    ): Promise<Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>[]>
  }
  registry: { environmentOf(page: Pick<Connection, 'id'>): { path: AbsolutePath } | null | undefined }
}

/**
 * Das Studio der Browser-Tabs mit seinen Quellen (design-studio/11): registrierte Dev-Herkünfte und
 * die Wurzel einer Datei (S12) aus der Ablage des Studios, die Umgebung aus dem Fenster.
 */
export function browserTabsOf({ parts, appFiles, files, ...studio }: BrowserStudioParts, later: () => Later) {
  const sources = createStudioSources({
    files,
    assignments: createStudioAssignments(studio.appData),
    sessionsOf: (environment) => later().sessions.environmentSessions(environment)
  })
  const resolve = createSourceResolver({
    environmentOf: (page) => later().registry.environmentOf(page)?.path,
    registeredOrigin: sources.registeredOrigin,
    fileRoot: async (environment, prototypeId) => (await sources.fileRoot(environment, prototypeId)).root
  })
  const captureStore = parts.captureStore(appFiles.file)
  return previewGuests({
    ...studio,
    browserHost: (log, line) => parts.browserHost(log, line),
    registered: { captureStore, resolve }
  })
}
