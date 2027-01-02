/** Erzeugt einen unterbrochenen nativen Lauf und lädt das Register in einem neuen Kern. */
import { expect, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { shareable } from './computer'

export function register(file: ReturnType<typeof storedFile>, pid: number) {
  const turnProcess = { pid, startedAt: pid, startOf: () => 'eins', exited: (old: number) => old !== pid }
  return testSessionRegister({ ...file, turnProcess }, { error: vi.fn() })
}

export async function interrupted() {
  const data = nativeAppData()
  const file = storedFile(data, APP_FILES.sessionRegister)
  const before = register(file, 12)
  const first = shareable({ data, sessionRegister: before })
  const { sessionId, start } = await first.open()
  await start()
  expect(before.read.get(sessionId)?.activity).toBe('running')
  // Nur die Registerdatei sichern. Weder den Lauf abschließen noch den Schreiber freigeben.
  before.shutdown()
  return { data, file, sessionId }
}
