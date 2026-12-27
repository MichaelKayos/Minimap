/** Start und Fortsetzen in einem Konto, das im Projekt aus ist (mehrere-konten/18, 19; D19, D20). */
import { expect, it, vi } from 'vitest'
import type { WindowConnection } from '@src/main/ports/connection'
import type { ClaudeCli } from '@src/main/ports/claude-cli'
import { startNewSession } from '@src/main/sessions/new-session'
import { resumeSession, type ResumeDependencies } from '@src/main/sessions/resume'
import { fakePage } from '@tests/fakes/connection'
import { aid, sid } from '@tests/fakes/session-id'
import { dependencies, folder, pageId, terminals } from './new-session-fakes'

const work = 'claude:arbeit'
const off = { kind: 'account-off', message: 'Konto in diesem Projekt aus' }
const page = () => ({ ...fakePage(pageId()), isClosed: () => false }) as WindowConnection

it.each([
  [{}, 'claude'],
  [{ account: work }, work],
  [{ providerId: 'codex' }, 'codex']
])('startet mit %j nichts, wenn %s aus ist', async (chosen, account) => {
  const run = vi.fn()
  const deps = dependencies(run)
  const accountStop = vi.fn((_root: string, id: string) => (id === account ? ('account-off' as const) : undefined))
  const input = { folder: '.', ...chosen } as never
  const result = await startNewSession({ ...deps, cli: { ...deps.cli, accountStop } }, folder, input, page())
  expect(result).toEqual({ ok: false, failure: off })
  expect(accountStop).toHaveBeenCalledWith(folder, account, folder)
  expect(run).not.toHaveBeenCalled()
})

it('startet nichts, wenn das Konto beim Anlegen des Ordners ausgeht', async () => {
  const run = vi.fn()
  const deps = dependencies(run)
  const accountStop = vi.fn().mockReturnValueOnce(undefined).mockReturnValue('account-off')
  const input = { folder: '.' } as never
  const result = await startNewSession({ ...deps, cli: { ...deps.cli, accountStop } }, folder, input, page())
  expect(result).toMatchObject({ ok: false, failure: off })
  expect(run).not.toHaveBeenCalled()
})

function resuming(found: { running: boolean; location?: string; stoppedAttachId?: string }) {
  const cli = {
    resumeInBackground: vi.fn(async () => ({ ok: true, value: { attachId: aid('neu') } })),
    accountOf: () => work,
    accountStop: vi.fn((_root: string, id: string) => (id === work ? ('account-off' as const) : undefined))
  }
  const holdStarting = vi.fn()
  const deps = {
    cli: cli as unknown as ClaudeCli,
    ...{ files: { folderAt: async () => true }, whereabouts: async () => found, holdStarting, terminals },
    ...{ cwdInEnvironment: async () => folder, inRemovedWorktree: () => false, sessionIdOf: async () => undefined },
    ...{ continuationOf: async () => undefined, worktreeOf: async () => undefined },
    reserveWorktreeShell: async () => ({ dispose: vi.fn() })
  } as unknown as ResumeDependencies
  return { cli, holdStarting, run: (id: string) => resumeSession(deps, folder, sid(id), page()) }
}

it('setzt eine beendete Session des ausgeschalteten Kontos nicht fort und weckt keine gestoppte', async () => {
  const ended = resuming({ running: false })
  expect(await ended.run('beendet')).toEqual({ outcome: 'failed', failure: off })
  expect(ended.cli.accountStop).toHaveBeenCalledWith(folder, work, folder)
  expect(ended.cli.resumeInBackground).not.toHaveBeenCalled()
  const stopped = resuming({ running: false, stoppedAttachId: aid('halt') })
  expect(await stopped.run('gestoppt')).toEqual({ outcome: 'failed', failure: off })
  expect(stopped.holdStarting).not.toHaveBeenCalled()
})

it('hängt eine laufende des ausgeschalteten Kontos weiter an (D20)', async () => {
  const live = resuming({ running: true, location: 'background' })
  expect(await live.run('laufend')).not.toHaveProperty('failure')
  expect(live.cli.accountStop).not.toHaveBeenCalled()
})
