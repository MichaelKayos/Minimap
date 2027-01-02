/** Die zweite Verbindung reißt ab, bevor sie einen eigenen Auftrag erhalten hat. */
import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { startNative } from '@src/main/sessions'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { confirmedSession } from '@tests/fakes/session-service'
import { root, shareable } from './computer'
import { interrupted, register } from './interrupted-native'

it.each(['sofort', 'nach Neustart ohne Register'])(
  'setzt einen nach Freigabe im Ruhezustand abgerissenen Chat ohne weitere Frage fort (%s)',
  async (when) => {
    const { data, file, sessionId } = await interrupted()
    const service = register(file, 20)
    const provider = fakeNativeProvider('wait')
    const start = vi.spyOn(provider, 'start')
    const { sessions } = shareable({ data, sessionRegister: service, provider })
    const found = sessions.find(root, sessionId)
    if ('reason' in found) throw Error(found.reason)
    expect(await found.value.resume(confirmedSession())).toHaveProperty('value')
    expect(found.value.snapshot).toMatchObject({ phase: 'free', lastRun: { result: { kind: 'unknown' } } })
    provider.report(sessionId, { kind: 'connection-lost' })
    expect(start).not.toHaveBeenCalled()
    if (when === 'sofort') {
      expect(await found.value.resume()).toHaveProperty('value')
      // Die alte Freigabe gilt nicht für einen danach neu begonnenen Auftrag.
      const options = { model: 'm', profile: 'read-only', effort: null } as const
      const draft = { sessionId, commandId: 'again', prompt: 'Weiter', options, references: [] }
      expect(await startNative(found.value, draft, { current: () => true })).toHaveProperty('value')
      expect(start).toHaveBeenCalledOnce()
      expect(found.value.snapshot.phase).toBe('active')
    }
    service.shutdown()
    const empty = storedFile(nativeAppData(), APP_FILES.sessionRegister)
    const again = shareable({ data, sessionRegister: register(empty, 30) }).sessions.find(root, sessionId)
    if ('reason' in again) throw Error(again.reason)
    const result = await again.value.resume()
    if (when === 'sofort') expect(result).toEqual({ reason: 'busy' })
    else expect(result).toHaveProperty('value')
  }
)
