import { absolutePath } from '@src/shared/brands'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { gitUsable, readCheckout, watchCheckout } from '@src/main/git/checkout-watch'
import type { GitFiles } from '@src/main/ports/git-files'
import type { CheckoutFacts } from '@src/shared/git/checkout-facts'
import type { CheckoutStatus } from '@src/shared/git/checkout-status'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'

const VERSION = gitOutput('git version 2.48.1.windows.1\n')
const HEADER = '# branch.oid 180c31ae806f740d874772cc803cb442599ba5f0\0# branch.head main\0'
const CLEAN = gitOutput(HEADER)
const CHANGED = gitOutput(`${HEADER}# branch.upstream origin/main\0# branch.ab +2 -1\0? neu.txt\0`)

/** Git-Ordner und Einträge darin als Pfade mit `/`; das System darf `\` nehmen. */
function filesWith(directories: string[], entries: string[] = []): GitFiles {
  const normal = (entry: string): string => entry.replaceAll('\\', '/')
  return {
    async kind(entry) {
      if (directories.includes(normal(entry))) return 'directory'
      return entries.includes(normal(entry)) ? 'file' : undefined
    },
    readText: async () => undefined
  }
}

const repo = filesWith(['/repo/.git'])

describe('gitUsable', () => {
  it('nur mit lesbarer, ausreichender Version', async () => {
    expect(await gitUsable(fakeGitCli({ version: VERSION }))).toBe(true)
    expect(await gitUsable(fakeGitCli())).toBe(false)
    expect(await gitUsable(fakeGitCli({ version: gitOutput('git version 2.10.0') }))).toBe(false)
    expect(await gitUsable(fakeGitCli({ version: gitOutput('', 1) }))).toBe(false)
  })
})

describe('readCheckout', () => {
  const read = (cli = fakeGitCli({ status: CLEAN }), files = repo) => readCheckout('/repo', { cli, files }, path.posix)

  it('sauber', async () => {
    expect(await read()).toEqual({ changes: 0, conflicts: 0, ahead: null, behind: null, operation: null })
  })

  it('Änderungen, voraus und zurück', async () => {
    expect(await read(fakeGitCli({ status: CHANGED }))).toEqual({
      changes: 1,
      conflicts: 0,
      ahead: 2,
      behind: 1,
      operation: null
    })
  })

  it('eine laufende Operation aus dem Git-Ordner', async () => {
    const files = filesWith(['/repo/.git', '/repo/.git/rebase-merge'])
    expect((await read(undefined, files))?.operation).toBe('rebase')
  })

  it('ohne Repo nichts und ohne Aufruf von git', async () => {
    const cli = fakeGitCli({ status: CLEAN })
    expect(await read(cli, filesWith([]))).toBeNull()
    expect(cli.statusCalls).toEqual([])
  })

  it.each([
    ['fehlt', { reason: 'missing' } as const],
    ['Zeitlimit', { reason: 'timeout' } as const],
    ['Exit-Code 128 (safe.directory)', gitOutput('', 128)],
    ['unlesbare Ausgabe', gitOutput('## main\n')]
  ])('bei Fehler (%s) nichts, nie „sauber“', async (_name, status) => {
    expect(await read(fakeGitCli({ status }))).toBeNull()
  })
})

describe('watchCheckout', () => {
  let close: (() => void) | undefined
  afterEach(() => close?.())

  it('meldet den Zustand und danach nur Änderungen', async () => {
    let status = CLEAN
    const seen: (CheckoutStatus | null)[] = []
    const watch = watchCheckout(
      absolutePath('/repo'),
      (now) => seen.push(now),
      {
        cli: fakeGitCli({ version: VERSION, status: () => status }),
        files: repo
      },
      10
    )
    close = watch.close
    await vi.waitFor(() => expect(seen).toHaveLength(1))
    expect(seen[0]?.changes).toBe(0)
    await new Promise((done) => setTimeout(done, 60))
    expect(seen).toHaveLength(1)
    status = CHANGED
    watch.now()
    await vi.waitFor(() => expect(seen).toHaveLength(2))
    expect(seen[1]?.changes).toBe(1)
  })

  it('ohne nutzbares git einmal nichts, danach kein Aufruf', async () => {
    const cli = fakeGitCli({ status: CLEAN })
    const seen: (CheckoutStatus | null)[] = []
    close = watchCheckout(absolutePath('/repo'), (now) => seen.push(now), { cli, files: repo }, 10).close
    await vi.waitFor(() => expect(seen).toEqual([null]))
    await new Promise((done) => setTimeout(done, 40))
    expect(cli.statusCalls).toEqual([])
  })

  it('meldet jedem Beobachter, was ein Blick fand, auch einen neuen Commit auf sauberem Stand (architecture/131)', async () => {
    let status = CLEAN
    const shown: (CheckoutStatus | null)[] = []
    const facts: (CheckoutFacts | null)[] = []
    const watch = watchCheckout(
      absolutePath('/repo'),
      (now) => shown.push(now),
      { cli: fakeGitCli({ version: VERSION, status: () => status }), files: repo },
      10,
      undefined,
      (seen) => facts.push(seen)
    )
    close = watch.close
    await vi.waitFor(() => expect(facts.length).toBeGreaterThan(0))
    expect(facts[0]).toEqual({
      checkout: '',
      branch: 'main',
      head: '180c31ae806f740d874772cc803cb442599ba5f0',
      status: 'clean',
      upstream: 'none'
    })
    status = gitOutput(`# branch.oid ${'d'.repeat(40)}\0# branch.head main\0`)
    watch.now()
    await vi.waitFor(() => expect(facts.at(-1)?.head).toBe('d'.repeat(40)))
    // Die Statusleiste zeigt nur Änderungen ihres Zustands: der neue Commit ändert ihn nicht.
    expect(shown).toHaveLength(1)
  })

  it('hält ein anderes git die Sperre des Index, sieht der Beobachter keinen Zwischenstand', async () => {
    const facts: (CheckoutFacts | null)[] = []
    const shown: (CheckoutStatus | null)[] = []
    close = watchCheckout(
      absolutePath('/repo'),
      (now) => shown.push(now),
      {
        cli: fakeGitCli({ version: VERSION, status: CLEAN }),
        files: filesWith(['/repo/.git'], ['/repo/.git/index.lock'])
      },
      10,
      undefined,
      (seen) => facts.push(seen)
    ).close
    await vi.waitFor(() => expect(shown).toHaveLength(1))
    expect(facts[0]).toBeNull()
  })

  it('nach dem Beenden kommt nichts mehr', async () => {
    const seen: (CheckoutStatus | null)[] = []
    const watch = watchCheckout(
      absolutePath('/repo'),
      (now) => seen.push(now),
      {
        cli: fakeGitCli({ version: VERSION, status: CLEAN }),
        files: repo
      },
      10
    )
    watch.close()
    await new Promise((done) => setTimeout(done, 40))
    expect(seen).toEqual([])
  })
})
