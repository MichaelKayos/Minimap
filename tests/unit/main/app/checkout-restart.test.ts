import { it, expect, vi } from 'vitest'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, realpath, rm, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { absolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { checkoutOwners } from '@src/main/adapters/checkout-owners'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { nativeOccupancy } from '@src/main/app/native-lifecycle'
import { nativeFoldersOf } from '@src/main/ipc/plugins/git/service'
import { reserveAutomaticFolder } from '@src/main/app/autopilot-parts'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { setup, config, open } from '../adapters/codex/test-server'

const platform = pathPlatformFor(process.platform)
const never = new Promise<void>(() => {})
async function fixture() {
  const temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-belegung-')))
  const root = absolutePath(join(temp, 'repo'))
  const other = absolutePath(join(temp, 'other'))
  const child = absolutePath(join(root, 'child'))
  const profile = join(temp, 'app')
  await mkdir(child, { recursive: true })
  await mkdir(other)
  const ledger = checkoutOwners(profile, nodeGitFiles)
  const restarted = checkoutOwners(profile, nodeGitFiles)
  const folders = nativeFoldersOf(
    platform,
    {
      linkedFolders: async () => [other],
      reserveShellFolder: () => ({ dispose: vi.fn() }),
      previousWriter: restarted.occupied
    },
    nodeGitFiles,
    nativeOccupancy(platform, () => ({ environmentSessions: async () => [] }), {
      isStartingIn: () => false,
      isStopping: () => false,
      isResuming: () => false
    })
  )
  return {
    root,
    other,
    child,
    profile,
    ledger,
    restarted,
    folders,
    close: () => rm(temp, { recursive: true, force: true, maxRetries: 4 })
  }
}

it('sperrt nach Neustart andere Threads und Automatik bis zum belegten Ende, die andere Kopie bleibt frei', async () => {
  const { root, other, child, ledger, folders, close } = await fixture()
  const old = spawn(process.execPath, ['-e', 'process.stdin.resume()'], { cwd: root, env: {}, windowsHide: true })
  const ended = once(old, 'close')
  try {
    await once(old, 'spawn')
    // Nach dem Absturz kann die alte App das Ende nicht mehr melden.
    // Die neue Instanz kennt nur den Profilordner und die echte Kind-PID.
    const first = setup(true)
    first.runtime.exited = never
    first.runtime.markWriter = (_cwd, thread) => ledger.mark(root, 'codex', open.accountId, thread, old.pid, never)
    await first.provider.open(open, first.emit)
    const request = parse(nativeStart, {
      sessionId: open.sessionId,
      runId: 'eins',
      prompt: 'Test',
      references: [],
      config: { ...config, profile: 'approval' }
    })
    expect(await first.provider.start(request)).toEqual({ value: true })
    first.latest().end()
    first.provider.dispose()
    expect(await folders.claim(root, undefined, true, { kind: 'chat', label: 'neu', attended: true })).toEqual({
      reason: 'busy'
    })
    expect(await folders.claimWriter(root, child, { kind: 'direct', attended: true })).toEqual({ reason: 'busy' })
    const read = await folders.claim(root, undefined, false)
    expect(read).toHaveProperty('value')
    if ('value' in read) read.value.dispose()
    expect(await reserveAutomaticFolder(folders, root, root, platform)).toBeUndefined()
    const independent = await reserveAutomaticFolder(folders, root, other, platform)
    expect(independent).toBeDefined()
    independent?.dispose()
    old.stdin.end()
    await ended
    const allowed = await reserveAutomaticFolder(folders, root, root, platform)
    expect(allowed).toBeDefined()
    expect(await reserveAutomaticFolder(folders, root, root, platform)).toBeUndefined()
    allowed?.dispose()
  } finally {
    old.stdin.end()
    await ended
    await close()
  }
})

it('bewahrt getrennte Belege und sperrt bei unbekannten Daten, ohne Klartext abzulegen', async () => {
  const { root, profile, ledger, restarted, close } = await fixture()
  try {
    const a = await ledger.mark(root, 'codex', 'geheim', 'auftrag', process.pid, never)
    const b = await ledger.mark(root, 'claude', 'geheim', 'zweiter', process.pid, never)
    expect(await ledger.occupied(root)).toBe(false)
    expect(await restarted.occupied(root)).toBe(true)
    const [folder] = await readdir(profile)
    const dir = join(profile, folder!)
    const names = await readdir(dir)
    expect(names).toHaveLength(2)
    expect(names.join('')).not.toMatch(/geheim|auftrag|zweiter/)
    a?.dispose()
    a?.dispose()
    expect(await restarted.occupied(root)).toBe(true)
    b?.dispose()
    await vi.waitFor(async () => expect(await restarted.occupied(root)).toBe(false))
    await writeFile(join(dir, 'unbekannt'), '')
    expect(await restarted.occupied(root)).toBe(true)
    expect(await restarted.mark(root, 'claude', 'a', 'b', process.pid, never)).toBeUndefined()
  } finally {
    await close()
  }
})
