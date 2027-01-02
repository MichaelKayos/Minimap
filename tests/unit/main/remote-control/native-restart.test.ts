/** Nach einem Kernabsturz kann das Handy keine unklare native Session freigeben. */
import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { confirmedSession } from '@tests/fakes/session-service'
import { shareable, shared } from './computer'
import { interrupted, register } from './interrupted-native'

async function phone(data: ReturnType<typeof nativeAppData>, sessionRegister: ReturnType<typeof register>) {
  const provider = fakeNativeProvider('wait')
  const resumed = vi.spyOn(provider, 'resume')
  const begun = vi.spyOn(provider, 'start')
  const { chat } = await shared({ data, sessionRegister, provider })
  const { id } = (await chat.list())[0]!
  const send = async () => chat.send(id, 'Weiter', (await chat.read(id))!.sequence)
  return { send, resumed, begun }
}

it.each(['vollständig', 'weg', 'unlesbar', 'leer', 'ohne Zeile'])(
  'lässt das Handy erst nach der Freigabe am Rechner einen abgerissenen nativen Chat fortsetzen (Register %s)',
  async (state) => {
    const { data, file, sessionId } = await interrupted()
    const saved = state === 'weg' ? storedFile(nativeAppData(), APP_FILES.sessionRegister) : file
    if (state === 'unlesbar') vi.spyOn(saved, 'read').mockReturnValue({ ok: false, reason: 'io' })
    if (state === 'leer') saved.update(() => ({}))
    if (state === 'ohne Zeile') saved.update(() => ({ format: 1, byEnvironment: {} }))
    const sessionRegister = register(saved, 20)
    const { send, resumed, begun } = await phone(data, sessionRegister)
    const blocked = state === 'unlesbar' || state === 'leer'
    expect(await send()).toEqual({ reason: blocked ? 'register' : 'busy' })
    expect(sessionRegister.read.get(sessionId)?.lifecycle).toBe('unclear')
    expect(resumed).not.toHaveBeenCalled()
    expect(begun).not.toHaveBeenCalled()

    const result = await sessionRegister.commands.settle(sessionId, confirmedSession())
    if (blocked) {
      expect(result).toBe('storage')
      expect(await send()).toEqual({ reason: 'register' })
      expect(resumed).not.toHaveBeenCalled()
      expect(begun).not.toHaveBeenCalled()
      return
    }
    expect(result).toBe('clear')
    expect(await send()).toEqual({ value: true })
    expect(resumed).toHaveBeenCalledOnce()
    expect(begun).toHaveBeenCalledOnce()
  }
)

it('behält eine gespeicherte Freigabe trotz unbekanntem Lauf im Verlauf beim nächsten Neustart', async () => {
  const { data, file, sessionId } = await interrupted()
  const second = register(file, 20)
  await phone(data, second)
  expect(await second.commands.settle(sessionId, confirmedSession())).toBe('clear')
  second.shutdown()
  const third = register(file, 30)
  const { send, resumed, begun } = await phone(data, third)
  expect(await send()).toEqual({ value: true })
  expect(resumed).toHaveBeenCalledOnce()
  expect(begun).toHaveBeenCalledOnce()
})

it('setzt einen ruhenden Chat auch ohne Registerdatei ohne Rückfrage fort', async () => {
  const data = nativeAppData()
  const first = shareable({ data, mode: 'complete' })
  const { start } = await first.open()
  await start()
  await first.sessions.shutdown()
  const sessionRegister = register(storedFile(data, APP_FILES.sessionRegister), 20)
  const { send, resumed, begun } = await phone(data, sessionRegister)
  expect(await send()).toEqual({ value: true })
  expect(resumed).toHaveBeenCalledOnce()
  expect(begun).toHaveBeenCalledOnce()
})

it('hält den angebundenen Chat ohne laufenden Auftrag bis zum bestätigten Ruhezustand gesperrt', async () => {
  const data = nativeAppData()
  const file = storedFile(data, APP_FILES.sessionRegister)
  const before = register(file, 12)
  const first = shareable({ data, mode: 'complete', sessionRegister: before })
  const { sessionId, start } = await first.open()
  await start()
  await vi.waitFor(() => expect(before.read.get(sessionId)?.activity).toBe('free'))
  expect(before.read.get(sessionId)?.writer).toBeTruthy()
  before.shutdown()
  const next = register(file, 20)
  // Beim Einlesen ist das alte Schreibrecht zunächst unklar. Erst der Verlauf bestätigt den abgeschlossenen Lauf.
  expect(next.read.get(sessionId)?.lifecycle).toBe('unclear')
  expect(next.commands.settle(sessionId)).toBe('unclear')
  const { send, resumed, begun } = await phone(data, next)
  expect(next.read.get(sessionId)).toMatchObject({ lifecycle: 'live', activity: 'free', writer: null })
  const confirm = vi.fn(async () => false)
  expect(await next.commands.settle(sessionId, { ...confirmedSession(), confirm })).toBe('clear')
  expect(confirm).not.toHaveBeenCalled()
  expect(await send()).toEqual({ value: true })
  expect(resumed).toHaveBeenCalledOnce()
  expect(begun).toHaveBeenCalledOnce()
})

it('erkennt den Lesefehler auch erst beim Freigabeversuch des Handys', async () => {
  const { data, file } = await interrupted()
  const read = vi.spyOn(file, 'read')
  const next = register(file, 20)
  const { send, resumed, begun } = await phone(data, next)
  expect(await send()).toEqual({ reason: 'busy' })
  read.mockReturnValue({ ok: false, reason: 'io' })
  expect(await send()).toEqual({ reason: 'register' })
  expect(resumed).not.toHaveBeenCalled()
  expect(begun).not.toHaveBeenCalled()
})
