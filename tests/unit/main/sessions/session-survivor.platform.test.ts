import { turnProcess } from '@src/main/adapters/turn-process'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

it('behält nach Ausfall des Kerns die Sperre eines lebenden Prozesses bis zum bestätigten Ende', async () => {
  const environment = absolutePath(await mkdtemp(join(tmpdir(), 'minimap-survivor-')))
  const child = fork(join(import.meta.dirname, '../../../fakes/session-survivor.mjs'), [], {
    detached: true,
    execArgv: [],
    stdio: ['ignore', 'ignore', 'ignore', 'ipc']
  })
  const open = () =>
    testSessionRegister(
      {
        ...storedFile(
          createAppData((name) => join(environment, name)),
          APP_FILES.sessionRegister
        ),
        turnProcess: turnProcess()
      },
      { error: vi.fn() }
    )
  const handle = sid('survivor')
  const row = { id: handle, cwd: environment, lastActivity: 1, archived: false, providerId: 'gemini' } as const
  try {
    expect((await once(child, 'message'))[0]).toBe('ready')
    const original = open()
    original.reports
      .terminal({
        environment,
        cwd: environment,
        handle,
        provider: 'gemini',
        kind: 'terminal',
        terminalId: String(child.pid),
        owner: 'window'
      })
      .live(child.pid)
    original.ownership.reserve(handle, 'terminal')
    await Promise.resolve()
    // Kein shutdown, dispose oder Ende. Der neue Kern liest nur das gespeicherte Profil.
    const book = open()
    const ownership = book.ownership
    const pong = once(child, 'message')
    child.send('ping')
    expect((await pong)[0]).toBe('alive')
    expect(book.project(environment, { ...row, status: undefined }).unclear).toBe(true)
    expect(ownership.reserve(handle, 'new-window')).toBeUndefined()
    const exit = once(child, 'exit')
    child.send('end')
    expect((await exit)[0]).toBe(0)
    expect(ownership.reserve(handle, 'new-window')).toBeUndefined()
    book.project(environment, { ...row, status: 'ended' })
    expect(ownership.reserve(handle, 'new-window')).toBeUndefined()
    expect(book.commands.settle(handle)).toBe('clear')
    expect(ownership.reserve(handle, 'new-window')?.fence).toBe(2)
    book.shutdown()
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill()
    await rm(environment, { recursive: true, force: true })
  }
})
