import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import type { GitFiles } from '@src/main/ports/git-files'
import { watchGitBranch } from '@src/main/git/branch-watch'

let environment: AbsolutePath
let seen: (string | undefined)[]
let close: (() => void) | undefined

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-branch-watch-'))))
  seen = []
  close = undefined
})

afterEach(async () => {
  close?.()
  await rm(environment, { recursive: true, force: true })
})

function watch(files: GitFiles = nodeGitFiles): void {
  close = watchGitBranch(environment, (branch) => seen.push(branch), files, 20)
}

const lastIs = (expected: string | undefined) => (): void => {
  expect(seen.at(-1)).toBe(expected)
}
const pause = (ms = 100): Promise<void> => new Promise((done) => setTimeout(done, ms))
const head = (text: string): Promise<void> => writeFile(join(environment, '.git', 'HEAD'), text)

/**
 * Ersetzt eine Datei wie Git. Unter Windows scheitert das mit EPERM, solange der
 * Wächter das Ziel gerade liest; Git versucht es dann kurz danach wieder. Die
 * Pausen sind ungleich lang: Im Takt des Wächters träfe jeder Versuch wieder
 * auf ein Lesen.
 */
async function replace(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EPERM' || attempt === 50) throw error
      await pause(1 + (attempt % 7) * 3)
    }
  }
}

describe('watchGitBranch', () => {
  it('meldet den Stand, auch ohne Repo, und danach nur Änderungen', async () => {
    watch()
    await vi.waitFor(() => expect(seen).toEqual([undefined]))
    await pause()
    expect(seen).toEqual([undefined])
  })

  it('folgt einem Wechsel, einem detached HEAD und dem Zurück', async () => {
    await mkdir(join(environment, '.git'))
    await head('ref: refs/heads/main\n')
    watch()
    await vi.waitFor(lastIs('main'))

    await head('ref: refs/heads/anderer\n')
    await vi.waitFor(lastIs('anderer'))

    await head('a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n')
    await vi.waitFor(lastIs('a1b2c3d'))

    await head('ref: refs/heads/anderer\n')
    await vi.waitFor(lastIs('anderer'))
  })

  it('erkennt, wenn ein Repo entsteht und wieder verschwindet', async () => {
    watch()
    await vi.waitFor(lastIs(undefined))

    await mkdir(join(environment, '.git'))
    await head('ref: refs/heads/main\n')
    await vi.waitFor(lastIs('main'))

    await rm(join(environment, '.git'), { recursive: true })
    await vi.waitFor(lastIs(undefined))
  })

  it('erkennt den Wechsel in einem Worktree', async () => {
    const gitDir = join(`${environment}-main`, 'worktrees', 'w')
    await mkdir(gitDir, { recursive: true })
    try {
      await writeFile(join(environment, '.git'), `gitdir: ${gitDir}\n`)
      await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/eins\n')
      watch()
      await vi.waitFor(lastIs('eins'))

      await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/zwei\n')
      await vi.waitFor(lastIs('zwei'))
    } finally {
      await rm(`${environment}-main`, { recursive: true, force: true })
    }
  })

  it('endet beim richtigen Stand und meldet unterwegs nichts doppelt', async () => {
    await mkdir(join(environment, '.git'))
    await head('ref: refs/heads/main\n')
    watch()
    await vi.waitFor(lastIs('main'))
    seen.length = 0

    // Wie bei einem Rebase: Git schreibt `HEAD` über eine Sperrdatei neu.
    for (let step = 0; step < 30; step++) {
      await writeFile(join(environment, '.git', 'HEAD.lock'), `ref: refs/heads/s${step}\n`)
      await replace(join(environment, '.git', 'HEAD.lock'), join(environment, '.git', 'HEAD'))
    }
    await head('ref: refs/heads/fertig\n')
    await vi.waitFor(lastIs('fertig'))
    await pause()
    expect(seen.at(-1)).toBe('fertig')
    expect(new Set(seen).size).toBe(seen.length)
  })

  /*
   * Wie viele Zwischenstände der Test oben sieht, hängt davon ab, wie schnell
   * das Dateisystem schreibt. Hier ist die Zeit fest: Was zwischen zwei Mal
   * Nachsehen passiert, ergibt genau eine Meldung.
   */
  it('fasst die Änderungen zwischen zwei Mal Nachsehen zu einer Meldung zusammen', async () => {
    vi.useFakeTimers()
    try {
      const gitDir = join(environment, '.git')
      let text = 'ref: refs/heads/main\n'
      const files: GitFiles = {
        kind: (path) => Promise.resolve(path === gitDir ? 'directory' : undefined),
        readText: (path) => Promise.resolve(path === join(gitDir, 'HEAD') ? text : undefined)
      }
      watch(files)
      await vi.advanceTimersByTimeAsync(0)
      expect(seen).toEqual(['main'])

      for (let step = 0; step < 30; step++) text = `ref: refs/heads/s${step}\n`
      text = 'ref: refs/heads/fertig\n'
      await vi.advanceTimersByTimeAsync(20)
      expect(seen).toEqual(['main', 'fertig'])

      // Ändert sich nichts mehr, meldet der Wächter auch nichts mehr.
      await vi.advanceTimersByTimeAsync(200)
      expect(seen).toEqual(['main', 'fertig'])

      // Eine Änderung je Mal Nachsehen kommt einzeln an.
      text = 'ref: refs/heads/eins\n'
      await vi.advanceTimersByTimeAsync(20)
      text = 'ref: refs/heads/zwei\n'
      await vi.advanceTimersByTimeAsync(20)
      expect(seen).toEqual(['main', 'fertig', 'eins', 'zwei'])
    } finally {
      close?.()
      close = undefined
      vi.useRealTimers()
    }
  })

  it('liest nach dem Beenden nichts mehr', async () => {
    let reads = 0
    const counting: GitFiles = {
      kind: (path) => {
        reads++
        return nodeGitFiles.kind(path)
      },
      readText: (path) => {
        reads++
        return nodeGitFiles.readText(path)
      }
    }
    watch(counting)
    await vi.waitFor(() => expect(reads).toBeGreaterThan(0))
    close?.()
    await pause(60)
    const after = reads
    await mkdir(join(environment, '.git'))
    await head('ref: refs/heads/neu\n')
    await pause(150)
    expect(reads).toBe(after)
    expect(seen).not.toContain('neu')
  })
})
