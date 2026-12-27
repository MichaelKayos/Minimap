import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, rename, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { runQuiet } from '@src/main/git/quiet-actions'

it(
  'Eine gemischte Auswahl verwirft weder die verfolgte Änderung noch fremde Dateien im ausgetauschten Ordner',
  { timeout: 30000 },
  async ({ onTestFinished }) => {
    const cwd = await mkdtemp(join(tmpdir(), 'git-verwerfen-'))
    onTestFinished(() => rm(cwd, { recursive: true, force: true, maxRetries: 5 }))
    const env = {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
      GIT_CONFIG_GLOBAL: join(cwd, 'empty-config'),
      GIT_CONFIG_NOSYSTEM: '1',
      HOME: cwd
    }
    const git = (...args: string[]) => promisify(execFile)('git', args, { cwd, env, windowsHide: true })
    const a = join(cwd, 'a')
    const b = join(cwd, 'b')
    await git('init', '--quiet')
    await writeFile(a, 'Basis')
    await git('add', 'a')
    await writeFile(a, 'Änderung')
    await writeFile(b, 'Neu')
    async function replace() {
      await rename(b, join(cwd, 'gesichert'))
      await mkdir(b)
      await writeFile(join(b, 'new.txt'), 'Fremd')
    }
    let restored = false
    const cli = gitCliOn({
      runGit: async (args) => {
        const result = await git(...args)
        if (args.includes('restore')) {
          restored = true
          await replace()
        }
        return { ...result, exitCode: 0 }
      }
    })
    const result = await runQuiet(cli, cwd, { kind: 'discard', tracked: ['a'], untracked: ['b'] })
    if (!restored) await replace()
    expect(await readFile(join(b, 'new.txt'), 'utf8')).toBe('Fremd')
    expect(await readFile(a, 'utf8')).toBe('Änderung')
    expect(result).toEqual({ reason: 'refused' })
    expect(restored).toBe(false)
  }
)
