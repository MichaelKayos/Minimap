/** Ein älterer Chatverlauf darf die Schreibsperre eines neueren Auftrags nicht aufheben. */
import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { memoryChatFiles } from '@tests/fakes/native-history'
import { confirmedSession } from '@tests/fakes/session-service'
import { root, shareable } from './computer'
import { register } from './interrupted-native'

it('behält bei zurückgefallenem Verlauf die Sperre des aktiven Schreibers bis zum Ja im Fenster', async () => {
  const data = nativeAppData()
  const file = storedFile(data, APP_FILES.sessionRegister)
  const before = register(file, 12)
  const first = shareable({ data, sessionRegister: before })
  const { sessionId, start } = await first.open()
  const history = memoryChatFiles(data)
  const files = history.names()
  if ('reason' in files) throw Error(files.reason)
  const backup = nativeAppData()
  const previous = memoryChatFiles(backup)
  for (const name of files.value) {
    const saved = history.read(name)
    if ('reason' in saved || !saved.value) throw Error('Verlauf fehlt')
    previous.write(name, saved.value)
  }
  await start()
  expect(before.read.get(sessionId)).toMatchObject({ activity: 'running', writer: { by: 'interactive' } })
  before.shutdown()
  // Nur der Verlauf fällt auf die Sicherung vor der Übergabe zurück. Das Register ist aktuell.
  const next = register(file, 20)
  const { sessions, provider } = shareable({ data: backup, sessionRegister: next })
  const resume = vi.spyOn(provider, 'resume')
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  expect(found.value.snapshot.phase).toBe('free')
  expect(await found.value.resume()).toEqual({ reason: 'busy' })
  expect(resume).not.toHaveBeenCalled()
  const decision = confirmedSession()
  const confirm = vi.spyOn(decision, 'confirm')
  expect(await found.value.resume(decision)).toHaveProperty('value')
  expect(confirm).toHaveBeenCalledOnce()
  expect(resume).toHaveBeenCalledOnce()
})
