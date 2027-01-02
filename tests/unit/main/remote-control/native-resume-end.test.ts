/** Ein beendeter Prozess und das Ergebnis des letzten Auftrags sind verschiedene Belege. */
import { parse } from 'valibot'
import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { accountId } from '@src/shared/sessions/native-values'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { confirmedSession } from '@tests/fakes/session-service'
import { root, shareable } from './computer'
import { interrupted, register } from './interrupted-native'

async function resumed() {
  const { data, file, sessionId } = await interrupted()
  const service = register(file, 20)
  const provider = fakeNativeProvider('wait')
  const started = vi.spyOn(provider, 'start')
  const { sessions } = shareable({ data, sessionRegister: service, provider })
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const item = found.value
  expect(await item.resume()).toEqual({ reason: 'busy' })
  expect(await item.resume(confirmedSession())).toHaveProperty('value')
  expect(item.snapshot).toMatchObject({ phase: 'free', lastRun: { result: { kind: 'unknown' } } })
  return { data, file, sessionId, item, provider, started, service }
}

it.each(['vollständig', 'weg'])(
  'merkt das bestätigte Schließen nach einer Freigabe auch ohne weiteren Auftrag (Register %s)',
  async (state) => {
    const { data, file, sessionId, item, started, service } = await resumed()
    expect(await service.commands.stop('interrupt', item)).toBe(true)
    expect(service.read.get(sessionId)).toMatchObject({ lifecycle: 'ended', reason: 'closed', writer: null })
    expect(started).not.toHaveBeenCalled()
    service.shutdown()
    const saved = state === 'weg' ? storedFile(nativeAppData(), APP_FILES.sessionRegister) : file
    const again = register(saved, 30)
    const { sessions } = shareable({ data, sessionRegister: again })
    const found = sessions.find(root, sessionId)
    if ('reason' in found) throw Error(found.reason)
    expect(await found.value.resume()).toHaveProperty('value')
  }
)

it('lässt nach der Freigabe die Anmeldung ohne neuen Auftrag wechseln', async () => {
  const { item, provider, started } = await resumed()
  const account = parse(accountId, 'neu')
  const local = item.snapshot.accountId
  provider.connection = async () => ({ state: 'ready', accountId: account, subscription: true })
  const resume = provider.resume
  provider.resume = async (input, emit) => {
    const reply = await resume({ ...input, accountId: local }, emit)
    return 'value' in reply ? { value: { ...reply.value, accountId: input.accountId } } : reply
  }
  expect(await item.acceptLogin()).toMatchObject({ value: { snapshot: { phase: 'free', accountId: account } } })
  expect(started).not.toHaveBeenCalled()
})

it('verlangt nach Verbindungsverlust und bestätigtem Ende beim erneuten Schließen kein Ja', async () => {
  const data = nativeAppData()
  const service = register(storedFile(data, APP_FILES.sessionRegister), 12)
  const provider = fakeNativeProvider('wait')
  const { sessions, open } = shareable({ data, sessionRegister: service, provider })
  const { sessionId, start } = await open()
  await start()
  provider.report(sessionId, { kind: 'connection-lost' })
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const item = found.value
  expect(await item.resume()).toHaveProperty('value')
  expect(item.snapshot.lastRun?.result.kind).toBe('unknown')
  expect(await item.close()).toEqual({ value: true })
  expect(service.read.get(sessionId)?.lifecycle).toBe('ended')
  expect(await item.resume()).toHaveProperty('value')
})
