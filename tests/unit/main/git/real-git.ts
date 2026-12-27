/** Ein leeres Repo in einem eigenen Ordner mit echtem `git`, für Tests, die dessen Verhalten brauchen. */
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, onTestFinished } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { gitEnvironment, spawnGit } from '@src/main/adapters/platform/git-launch'

/** Auf `main`, mit einer eigenen Git-Konfiguration, auch bei Aufruf aus einem Git-Hook; nach dem Test ist es weg. */
export async function realGitRepo() {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
  onTestFinished(() => rm(root, { recursive: true, force: true, maxRetries: 3 }))
  const repo = root.replaceAll('\\', '/') + '/repo'
  await mkdir(repo)
  const env = gitEnvironment({
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(root, 'gitconfig'),
    HOME: root,
    XDG_CONFIG_HOME: root
  })
  const cli = gitCliOn({ runGit: (args, options) => spawnGit('git', args, { ...options, env }) })
  async function git(...args: string[]) {
    const run = await spawnGit('git', args, { cwd: repo, timeoutMs: 10000, env })
    expect(run).toMatchObject({ exitCode: 0 })
    return 'stdout' in run ? run.stdout : ''
  }
  /** Ohne Erwartung an den Exit-Code, etwa ein Merge mit Konflikt. */
  const gitMay = (...args: string[]) => spawnGit('git', args, { cwd: repo, timeoutMs: 10000, env })
  await git('init', '-b', 'main')
  return { repo, cli, git, gitMay, env }
}
