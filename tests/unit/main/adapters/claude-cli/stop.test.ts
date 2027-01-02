/** Nach der Vorbereitung des Aufrufs entscheidet auch der letzte Startversuch noch einmal. */
import { expect, it, vi } from 'vitest'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import { linuxFlavor } from '@src/main/adapters/platform/linux'
import { createUnixPlatform, type DirectRun, type LoginShell } from '@src/main/adapters/platform/unix'
import { ClaudeNotStarted, createWindowsPlatform } from '@src/main/adapters/platform/win32'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { deferred } from '@tests/support/deferred'

const id = checkedAttachId('1234abcd')

it('startet nach Widerruf in der Login-Shell weder das Programm noch den Shell-Befehl', async () => {
  const started = deferred<void>()
  const resolved = deferred<void>()
  const shell = vi.fn<LoginShell>(async () => {
    started.resolve()
    await resolved.promise
    return { exitCode: 0, stdout: 'claude: alias\n\0\n\0', stderr: '' }
  })
  const direct = vi.fn<DirectRun>()
  const platform = createUnixPlatform(linuxFlavor('bash'), shell, direct)
  let valid = true
  const stop = claudeCli(cliCallsOn(platform)).stop(id, () => {
    if (!valid) throw new Error('widerrufen')
  })
  await started.promise
  valid = false
  resolved.resolve()
  await expect(stop).rejects.toThrow('widerrufen')
  expect(shell).toHaveBeenCalledOnce()
  expect(direct).not.toHaveBeenCalled()
})

it('prüft vor dem erneuten Windows-Start, wenn das erste Programm fehlt', async () => {
  let valid = true
  const run = vi.fn(async () => {
    valid = false
    throw new ClaudeNotStarted('ENOENT')
  })
  const platform = createWindowsPlatform({
    find: () => ({ file: 'claude.exe', found: 'claude.exe', prefixArgs: [] }),
    exists: () => false,
    run,
    findGit: () => undefined,
    runGit: async () => ({ reason: 'failed' })
  })
  const stop = claudeCli(cliCallsOn(platform)).stop(id, () => {
    if (!valid) throw new Error('widerrufen')
  })
  await expect(stop).rejects.toThrow('widerrufen')
  expect(run).toHaveBeenCalledOnce()
})
