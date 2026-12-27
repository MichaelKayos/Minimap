import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { runQuiet } from '@src/main/git/quiet-actions'

it(
  'eine zweite Git-Instanz stellt B vor A, alte Positionsaufträge lassen beide Stashes unberührt',
  { timeout: 60000 },
  async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'minimap-stash-'))
    const file = join(cwd, 'datei.txt')
    const env = {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
      GIT_CONFIG_GLOBAL: join(cwd, 'empty-config'),
      GIT_CONFIG_NOSYSTEM: '1',
      HOME: cwd
    }
    const git = (...args: string[]) =>
      promisify(execFile)(
        'git',
        [
          '-c',
          'user.name=Test',
          '-c',
          'user.email=test@example.invalid',
          '-c',
          'core.hooksPath=',
          '-c',
          'commit.gpgsign=false',
          '-c',
          'core.autocrlf=false',
          ...args
        ],
        { cwd, env, windowsHide: true }
      )
    let beforeApply: (() => Promise<void>) | undefined
    const cli = gitCliOn({
      async runGit(args) {
        if (args.includes('apply')) await beforeApply?.()
        return { ...(await git(...args)), exitCode: 0 }
      }
    })
    const list = async () => (await git('stash', 'list', '--format=%H')).stdout.trim().split(/\r?\n/)
    try {
      await git('init', '--quiet')
      await writeFile(file, 'Basis\n')
      await git('add', 'datei.txt')
      await git('commit', '-qm', 'Basis')
      await writeFile(file, 'A\n')
      await git('stash', 'push', '-m', 'A')
      const selected = (await list())[0]!
      const original = { kind: 'stash-drop', index: 0 } as const
      const other = join(cwd, 'zweite-kopie')
      await git('worktree', 'add', '--detach', other, 'HEAD')
      await writeFile(join(other, 'datei.txt'), 'B\n')
      await git('-C', other, 'stash', 'push', '-m', 'A')
      const before = await list()
      expect(before).toHaveLength(2)
      expect(before[1]).toBe(selected)
      const result = await runQuiet(cli, cwd, original)
      expect(await list()).toEqual(before)
      expect(result).toEqual({ reason: 'refused' })
      for (const kind of ['stash-pop', 'stash-apply'] as const) {
        expect(await runQuiet(cli, cwd, { kind, index: 0 })).toEqual({ reason: 'refused' })
      }
      expect(await list()).toEqual(before)
      const apply = { kind: 'stash-apply', hash: selected, index: 0 } as const
      expect(await runQuiet(cli, cwd, apply)).toEqual({ reason: 'refused' })
      expect(await readFile(file, 'utf8')).toBe('Basis\n')
      // Lokale Ersetzungen dürfen nicht B als Vorschau von A zeigen.
      await git('replace', selected, before[0]!)
      expect((await git('show', selected + ':datei.txt')).stdout).toBe('B\n')
      const preview = await cli.commitPatch(cwd, selected, ['datei.txt'])
      expect(preview).toMatchObject({ stdout: expect.stringContaining('+A') })
      // Noch zwischen Prüfung und Wirkung ändert eine zweite Arbeitskopie die Reihenfolge.
      beforeApply = async () => {
        await writeFile(join(other, 'datei.txt'), 'C\n')
        await git('-C', other, 'stash', 'push', '-m', 'A')
      }
      expect(await runQuiet(cli, cwd, { ...apply, index: 1 })).toMatchObject({ exitCode: 0 })
      expect((await list()).slice(1)).toEqual(before)
      expect(await readFile(file, 'utf8')).toBe('A\n')
      expect((await git('diff', '--cached', '--name-only')).stdout).toBe('')
      await git('replace', '-d', selected)
      // Selbst mehrere Einträge mit derselben Objekt-ID bleiben unangetastet.
      await git('stash', 'store', '-m', 'Kopie', selected)
      const duplicate = await list()
      expect(duplicate.filter((hash) => hash === selected)).toHaveLength(2)
      expect(await runQuiet(cli, cwd, original)).toEqual({ reason: 'refused' })
      expect(await list()).toEqual(duplicate)
    } finally {
      await rm(cwd, { recursive: true, force: true, maxRetries: 5 })
    }
  }
)
