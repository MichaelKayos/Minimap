import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeFolders } from '@src/main/git/native-folders'
import { createGitActions } from '@src/main/git/git-actions'
import { gitWriterAuthorization } from '@src/main/ipc/plugins/git/routes/git-writer'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import type { Occupancy } from '@src/shared/sessions/checkout-occupancy'
import type { GitAction } from '@src/shared/git/git-actions'

const root = absolutePath('/repo')
const sub = absolutePath('/repo/src')
const action = { kind: 'switch', branch: 'thema' } as const

function fixture() {
  let generation = 1
  const occupied = vi.fn(async () => (): Occupancy => false)
  const folders = createNativeFolders({
    platform: 'posix',
    realPath: async (folder) => folder,
    directoryId: async (folder) => folder,
    reserve: () => ({ dispose: vi.fn() }),
    linked: async () => [],
    occupied
  })
  const message = vi.fn(async () => 0)
  const page = fakePage(7)
  const cli = fakeGitCli({
    switchBranch: gitOutput(''),
    status: gitOutput('# branch.oid abc\0# branch.head main\0# branch.ab +0 -0\0')
  })
  const ptys = fakePtyPort()
  const authorize = gitWriterAuthorization(folders, { message }, cli)
  const actions = createGitActions({
    cli,
    files: {
      kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined),
      realPath: async (at) => at,
      directoryId: async (at) => at + generation,
      readText: async () => undefined
    },
    platform: 'posix',
    visible: { pty: ptys.port, gitTerminal: async () => ({ file: 'git', name: 'git', args: [], env: {} }) },
    refresh: vi.fn()
  })
  const caller = { page: page.pageId, requestId: 1, prompt: vi.fn(), output: vi.fn() }
  const run = () =>
    actions.run(sub, action, {
      ...caller,
      authorize: (...args) => authorize(...args, page)
    })
  return {
    folders,
    message,
    cli,
    run,
    actions,
    occupied,
    authorize,
    caller,
    page,
    ptys,
    replace: () => {
      generation++
    }
  }
}

const manualCases: [GitAction, string][] = [
  [{ kind: 'track', remote: 'origin', branch: 'neu' }, 'origin/neu'],
  [{ kind: 'pull', mode: 'ff-only' }, 'ff-only'],
  [{ kind: 'stash-apply', index: 2, hash: 'a'.repeat(40) }, 'Stash 2'],
  [{ kind: 'stash-push' }, 'Stash legen'],
  [{ kind: 'discard', tracked: ['a', 'b'], untracked: [] }, '2 Dateien'],
  [{ kind: 'abort', operation: 'merge' }, 'merge abbrechen'],
  [{ kind: 'continue', operation: 'rebase' }, 'rebase fortsetzen']
]

it.each(manualCases)('die manuelle Ausnahme nennt den konkreten Schritt %j', async (step, word) => {
  const { folders, authorize, caller, page, message } = fixture()
  await folders.claimWriter(root, root, { kind: 'chat', label: 'Agent', canShare: () => true })
  expect(await authorize(root, root, step, caller, page)).toBe('cancelled')
  expect(message).toHaveBeenCalledOnce()
  expect(message).toHaveBeenCalledWith(
    page,
    expect.objectContaining({ message: expect.stringContaining(word), cancelId: 0, defaultId: 0 })
  )
})

it('P1-D: Austausch während der letzten Belegungsabfrage sperrt auch den vorbereiteten Pull', async () => {
  const { actions, caller, authorize, page, occupied, replace, ptys } = fixture()
  occupied.mockImplementation(async () => {
    if (occupied.mock.calls.length === 3) replace()
    return () => false
  })
  const spawn = vi.spyOn(ptys.port, 'spawn').mockImplementation(() => {
    throw Error('unerwarteter Start')
  })
  const result = await actions.run(
    root,
    { kind: 'pull', mode: 'ff-only' },
    {
      ...caller,
      authorize: (...args) => authorize(...args, page)
    }
  )
  expect(occupied).toHaveBeenCalledTimes(3)
  expect(spawn).not.toHaveBeenCalled()
  expect(result).toEqual({ ok: false, reason: 'refused' })
})

it('P1-A: nach der Pfadprüfung sperrt auch ein gerade fortgesetztes Terminal die Ausführung', async () => {
  const { cli, run, occupied } = fixture()
  cli.effectiveRoot = async () => {
    occupied.mockResolvedValue(() => 'blocked')
    return gitOutput(root)
  }
  expect(await run()).toHaveProperty('ok', false)
  expect(cli.calls).toEqual([])
})

it('P1-A: die teilbare Arbeit darf bis zum Start nicht in den Stopp wechseln', async () => {
  const { cli, run, folders, message } = fixture()
  let running = true
  await folders.claimWriter(root, root, { kind: 'direct', canShare: () => running })
  message.mockResolvedValue(1)
  cli.effectiveRoot = async () => {
    running = false
    return gitOutput(root)
  }
  expect(await run()).toHaveProperty('ok', false)
  expect(cli.calls).toEqual([])
})

it('bindet eine manuelle Zustimmung an die angezeigte Aktion und den Checkout-Stand', async () => {
  const { folders, cli, message, run, page } = fixture()
  await folders.claimWriter(root, root, { kind: 'direct', label: 'Dokumentation', canShare: () => true })
  message.mockImplementationOnce(async () => {
    cli.status = async () => gitOutput('# branch.oid def\0# branch.head anders\0')
    return 1
  })
  expect(await run()).toEqual({ ok: false, reason: 'refused' })
  expect(message).toHaveBeenCalledWith(
    page,
    expect.objectContaining({
      message: expect.stringContaining('thema'),
      detail: expect.stringContaining('Dokumentation'),
      defaultId: 0
    })
  )
  expect(cli.calls).toEqual([])
})

it.each(['chat', 'direct', 'workflow'] as const)('P1-A: %s braucht je Wechsel eine eigene Zustimmung', async (kind) => {
  const { folders, message, cli, run } = fixture()
  const hold = await folders.claimWriter(root, root, { kind, label: 'Dokumentation', canShare: () => true })
  if ('reason' in hold) throw Error(hold.reason)
  expect(await run()).toEqual({ ok: false, reason: 'cancelled' })
  expect(cli.calls).toEqual([])
  message.mockResolvedValueOnce(1)
  expect(await run()).toEqual({ ok: true })
  expect(await folders.claim(root, undefined, true)).toEqual({ reason: 'busy' })
  expect(await run()).toEqual({ ok: false, reason: 'cancelled' })
  expect(message).toHaveBeenCalledTimes(3)
  expect(cli.calls.filter((call) => call.command === 'switchBranch')).toHaveLength(1)
  hold.value.dispose()
})

it('P1-A: während Git schreibt bleiben auch Unterordner für Automatik und direkten Start gesperrt', async () => {
  const { folders, authorize, caller, page } = fixture()
  const lease = await authorize(sub, root, action, caller, page)
  if (typeof lease === 'string') throw Error(lease)
  expect(await folders.claim(root, undefined, true)).toEqual({ reason: 'busy' })
  expect(await folders.claimWriter(sub, sub, { kind: 'direct', attended: true })).toEqual({ reason: 'busy' })
  lease.dispose()
  expect(await folders.claim(root, undefined, true)).toHaveProperty('value')
})

it('P1-A: Unbekannte Belegung und nicht teilbare Arbeit erlauben keinen Wechsel', async () => {
  const { occupied, folders, message, cli, run } = fixture()
  occupied.mockRejectedValueOnce(new Error('keine Sitzungsliste'))
  expect(await run()).toHaveProperty('ok', false)
  await folders.claimWriter(sub, sub, { kind: 'direct' })
  expect(await run()).toEqual({ ok: false, reason: 'busy' })
  expect(message).not.toHaveBeenCalled()
  expect(cli.calls).toEqual([])
})

it('P1-A: ein neuer Schreiber während der Frage entwertet die Zustimmung', async () => {
  const { folders, message, cli, run } = fixture()
  await folders.claimWriter(root, root, { kind: 'direct', attended: true, canShare: () => true })
  message.mockImplementationOnce(async () => {
    await folders.claimWriter(root, root, { kind: 'chat', attended: true, canShare: () => true })
    return 1
  })
  expect(await run()).toEqual({ ok: false, reason: 'busy' })
  expect(cli.calls).toEqual([])
})

it('P1-A: Fensterende während der Frage verhindert die Wirkung und gibt die Reservierung frei', async () => {
  const { folders, actions, message, cli, run } = fixture()
  const first = await folders.claimWriter(root, root, { kind: 'chat', canShare: () => true })
  if ('reason' in first) throw Error(first.reason)
  message.mockImplementationOnce(async () => {
    actions.cancelPage(7)
    return 1
  })
  expect(await run()).toEqual({ ok: false, reason: 'cancelled' })
  expect(cli.calls).toEqual([])
  first.value.dispose()
  expect(await run()).toEqual({ ok: true })
})

it('eine andere externe Session entwertet die Bestätigung auch bei gleicher Anzahl', async () => {
  const { occupied, run, message, cli } = fixture()
  occupied.mockResolvedValue(() => ({ ids: ['a'], labels: ['Erste Session'] }))
  message.mockImplementationOnce(async () => {
    occupied.mockResolvedValue(() => ({ ids: ['b'], labels: ['Andere Session'] }))
    return 1
  })
  expect(await run()).toEqual({ ok: false, reason: 'busy' })
  expect(message).toHaveBeenCalledOnce()
  expect(cli.calls).toEqual([])
})
