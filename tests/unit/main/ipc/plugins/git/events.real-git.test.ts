/**
 * `git.*` gegen ein echtes Repository (architecture/131): Commit, Branchwechsel und Merge-Konflikt, ausgeführt mit
 * `git` wie im Terminal außerhalb der App, melden je ein Ereignis. Der Wächter des Checkouts sieht dabei so hin wie
 * in der App, nur in kürzerem Abstand.
 */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { watchCheckout } from '@src/main/git/checkout-watch'
import { createGitEvents } from '@src/main/ipc/plugins/git/events'
import { publishPluginEvent } from '@src/main/ipc/plugins/plugin-events'
import { absolutePath } from '@src/shared/brands'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'
import { realGitRepo } from '../../../git/real-git'

/** Lang genug für den Abstand des Wächters (wächst ohne Änderung aufs Vierfache) und die Sammelzeit. */
const SETTLE_MS = 1_200

describe('git.* aus einem echten Repository', () => {
  it('Commit, Branchwechsel und Merge-Konflikt im Terminal melden je ein Ereignis', { timeout: 60_000 }, async () => {
    const { repo, cli, git, gitMay } = await realGitRepo()
    const write = (name: string, text: string) => writeFile(join(repo, name), text)
    await git('config', 'user.email', 'test@example.invalid')
    await git('config', 'user.name', 'Test')
    await git('config', 'commit.gpgsign', 'false')
    // Zwei Branches, die dieselbe Zeile ändern: Der spätere Merge hat einen Konflikt.
    await write('a.txt', '1\n')
    await git('add', 'a.txt')
    await git('commit', '-m', 'eins')
    await git('switch', '-c', 'other')
    await write('a.txt', '2\n')
    await git('commit', '-am', 'zwei')
    await git('switch', 'main')
    await write('a.txt', '3\n')
    await git('commit', '-am', 'drei')

    const events = recordingEvents()
    const source = createGitEvents({ publish: (name, payload) => publishPluginEvent(events, 'git', name, payload) })
    const environment = absolutePath(repo)
    const observation = source.open(environment)
    let looks = 0
    const watch = watchCheckout(
      environment,
      () => undefined,
      { cli, files: nodeGitFiles },
      50,
      undefined,
      (facts) => {
        looks += 1
        observation.seen(facts)
      }
    )
    const settle = () => new Promise((done) => setTimeout(done, SETTLE_MS))
    try {
      await vi.waitFor(() => expect(looks).toBeGreaterThan(0), { timeout: 10_000 })
      await settle()
      // Der erste Blick meldet nichts.
      expect(events.names()).toEqual([])

      const before = (await git('rev-parse', 'HEAD')).trim()
      await git('commit', '--allow-empty', '-m', 'leer')
      const after = (await git('rev-parse', 'HEAD')).trim()
      await vi.waitFor(() => expectEvent(events, 'git.head-moved'), { timeout: 10_000 })
      await settle()
      expectEvent(events, 'git.head-moved', { checkout: '', from: before, to: after, branch: 'main' })
      expect(events.names()).toEqual(['git.head-moved'])

      await git('switch', '-c', 'side')
      await vi.waitFor(() => expectEvent(events, 'git.branch-changed'), { timeout: 10_000 })
      await settle()
      expectEvent(events, 'git.branch-changed', { from: 'main', to: 'side' })
      expect(events.names()).toEqual(['git.head-moved', 'git.branch-changed'])

      const merge = await gitMay('merge', 'other')
      expect(merge).toMatchObject({ exitCode: 1 })
      await vi.waitFor(() => expectEvent(events, 'git.status-changed'), { timeout: 10_000 })
      await settle()
      expectEvent(events, 'git.status-changed', { state: 'conflict' })
      expect(events.names()).toEqual(['git.head-moved', 'git.branch-changed', 'git.status-changed'])
    } finally {
      watch.close()
      observation.close()
      source.dispose()
    }
  })
})
