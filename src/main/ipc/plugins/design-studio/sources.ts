import type { AbsolutePath } from '../../../../shared/brands'
import type { Session } from '../../../../shared/session'
import { createSourceResolver, type PreviewGuests } from '../../../chat-preview'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { AppFiles } from '../../../host'
import type { CaptureStore } from '../../../ports/capture-store'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Connection } from '../../../ports/connection'
import type { Disposable } from '../../../ports/disposable'
import { createStudioSources } from '../../../studio'

interface BrowserStudioParts {
  activeMarking(root: AbsolutePath): Promise<number | undefined>
  captureStore(file: AppFiles['file']): CaptureStore
  appFiles: Pick<AppFiles, 'file'>
  files: Pick<EnvironmentFiles, 'list' | 'readText'>
  studioProfile: StudioProfile
  /** Die Gäste des Kerns, bei denen das Studio sich anmeldet. */
  guests: Pick<PreviewGuests, 'register'>
  sessions: {
    environmentSessions(
      environment: AbsolutePath
    ): Promise<Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>[]>
  }
  registry: { environmentOf(page: Pick<Connection, 'id'>): { path: AbsolutePath } | null | undefined }
}

/**
 * Die Browser-Tabs des Studios mit ihren Quellen (design-studio/11): registrierte Dev-Herkünfte und die Wurzel
 * einer Datei (S12) aus der Ablage des Studios, die Umgebung aus dem Fenster. Das Studio meldet sie bei den Gästen
 * des Kerns an (erweiterungen/30); `dispose` der Anmeldung schließt seine Tabs, etwa beim Abschalten (erweiterungen/36).
 */
export function browserTabsOf(parts: BrowserStudioParts): Disposable {
  const { files, guests, sessions, registry } = parts
  const sources = createStudioSources({
    files,
    assignments: parts.studioProfile.assignments,
    sessionsOf: (environment) => sessions.environmentSessions(environment)
  })
  const resolve = createSourceResolver({
    environmentOf: (page) => registry.environmentOf(page)?.path,
    registeredOrigin: sources.registeredOrigin,
    fileRoot: async (environment, prototypeId) => (await sources.fileRoot(environment, prototypeId)).root
  })
  return guests.register({
    activeMarking: parts.activeMarking,
    captureStore: parts.captureStore(parts.appFiles.file),
    resolve
  })
}
