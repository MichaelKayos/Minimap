/** Register und Entwurfsablage für die Tests am Kern und an der Fensterroute. */
import { vi } from 'vitest'
import { withNativeDrafts } from '@src/main/adapters/app-data/native-drafts'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { testNativeSessions } from '@tests/fakes/native-registry'
import { testSessionRegister } from '@tests/fakes/session-service'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryHistory } from '@tests/fakes/native-history'

export function openDraftSessions(appData: ReturnType<typeof memoryAppData>['appData'], allows?: () => boolean) {
  const service = testSessionRegister(storedFile(appData, APP_FILES.sessionRegister), { error: vi.fn() })
  const history = withNativeDrafts(memoryHistory(appData), appData)
  const provider = fakeNativeProvider('complete')
  const sessions = testNativeSessions(
    history,
    provider,
    fakeNativeFolders(),
    undefined,
    allows,
    service.ownership,
    [],
    {
      sessionRegister: service,
      sessions: allows
        ? createSessionEvents({ sessionRegister: service, sink: undefined, environments: () => [] })
        : undefined
    }
  )
  return { service, history, sessions, provider }
}
