import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'
import { gitEnvironment, gitTerminalCommand, spawnGit } from '@src/main/adapters/platform/git-launch'

it('P1-D: Git schreibt trotz geerbter Umleitung nur in den Index der geprüften Arbeitskopie', async ({
  onTestFinished
}) => {
  const base = await mkdtemp(join(tmpdir(), 'git-umleitung-'))
  onTestFinished(() => rm(base, { recursive: true, force: true, maxRetries: 5 }))
  const clean = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_GLOBAL: join(base, 'empty-config'),
    GIT_CONFIG_NOSYSTEM: '1',
    HOME: base
  }
  const own = join(base, 'eigen')
  const other = join(base, 'fremd')
  const git = async (cwd: string, args: string[], env: NodeJS.ProcessEnv = clean) =>
    (await promisify(execFile)('git', args, { cwd, env, windowsHide: true })).stdout.trim()
  for (const repo of [own, other]) {
    await git(base, ['init', '--quiet', repo])
    await writeFile(join(repo, 'still'), repo)
    await writeFile(join(repo, 'sichtbar'), repo)
  }
  const foreign = join(other, '.git')
  const inherited = {
    ...clean,
    GIT_DIR: foreign,
    GIT_WORK_TREE: other,
    GIT_COMMON_DIR: foreign,
    GIT_INDEX_FILE: join(foreign, 'index'),
    GIT_OBJECT_DIRECTORY: join(foreign, 'objects')
  }
  await git(own, ['add', '--', 'still'], gitEnvironment(inherited))
  const command = gitTerminalCommand('git', inherited)
  if (!command) throw new Error('Git nicht gefunden')
  await git(own, ['add', '--', 'sichtbar'], command.env)
  expect(await git(other, ['ls-files'])).toBe('')
  expect((await git(own, ['ls-files'])).split(/\r?\n/)).toEqual(['sichtbar', 'still'])
  expect(inherited.GIT_DIR).toBe(foreign)
})

it('P1-D: Keine pfadbezogenen oder indirekten Git-Vorgaben, auch bei Windows-Schreibweise', () => {
  const keep = { SSH_AUTH_SOCK: '/agent', GIT_ASKPASS: 'ask', GIT_CONFIG_GLOBAL: 'user' }
  const inherited = {
    ...keep,
    git_dir: 'fremd',
    Git_Index_File: 'fremd',
    GIT_ALTERNATE_OBJECT_DIRECTORIES: 'fremd',
    GIT_DISCOVERY_ACROSS_FILESYSTEM: '1',
    GIT_CEILING_DIRECTORIES: 'fremd'
  }
  expect(gitTerminalCommand('git', inherited)?.env).toEqual(keep)
  expect(gitEnvironment(inherited)).toEqual({ ...keep, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' })
})

it.each([
  { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.worktree', GIT_CONFIG_VALUE_0: 'fremd' },
  { git_config_parameters: "'commit.gpgSign'='true'" },
  { GIT_CONFIG: 'fremd' }
])('Aufrufbezogene Konfiguration verhindert beide Starts, statt Projektregeln zu umgehen', async (override) => {
  const env = gitEnvironment(override)
  expect(env).toMatchObject(override)
  expect(gitTerminalCommand('git', override)).toBeUndefined()
  expect(await spawnGit(process.execPath, ['--version'], { env, timeoutMs: 5000 })).toEqual({ reason: 'refused' })
})

it('Geerbte HTTP- und Anmeldeeinstellungen bleiben verfügbar', async () => {
  const config = {
    GIT_CONFIG_COUNT: '2',
    GIT_CONFIG_KEY_0: 'credential.helper',
    GIT_CONFIG_VALUE_0: 'test',
    GIT_CONFIG_KEY_1: 'http.followRedirects',
    GIT_CONFIG_VALUE_1: 'false'
  }
  expect(gitTerminalCommand('git', config)?.env).toEqual(config)
  const result = await spawnGit(process.execPath, ['--version'], { env: gitEnvironment(config), timeoutMs: 5000 })
  expect(result).toMatchObject({ exitCode: 0 })
})
