/**
 * Eine Sandbox mit echtem `git` (ADR 0048): genau ein Commit, nichts Offenes, unabhängig von der Konfiguration des
 * Nutzers und ohne eine Spur in seinem Heimatordner (ADR 0028).
 */
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { sandboxGit } from '@src/main/adapters/git-cli/sandbox'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { gitEnvironment, spawnGit } from '@src/main/adapters/platform/git-launch'
import { createSandboxes } from '@src/main/sandbox'
import { setupContext } from '@src/main/setup'
import { absolutePath } from '@src/shared/brands'

let temp = ''
afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(temp, { recursive: true, force: true, maxRetries: 3 })
})

/** Jede Datei unter dem Ordner mit ihrem Inhalt. */
async function snapshot(folder: string): Promise<Record<string, string>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file, await readFile(file, 'utf8')])))
}

/** Ein Heimatordner mit Daten der Anbieter und einer Git-Konfiguration, die jeden gewöhnlichen Commit verhindert. */
async function hostileHome(home: string): Promise<void> {
  await mkdir(join(home, '.claude'), { recursive: true })
  await mkdir(join(home, '.codex'))
  await mkdir(join(home, 'hooks'))
  await mkdir(join(home, 'vorlage', 'info'), { recursive: true })
  await writeFile(join(home, '.claude', 'settings.json'), '{}')
  await writeFile(join(home, '.claude.json'), '{}')
  await writeFile(join(home, '.codex', 'config.toml'), '')
  await writeFile(join(home, 'hooks', 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  await writeFile(join(home, 'vorlage', 'info', 'exclude'), '*\n')
  await writeFile(join(home, 'ignoriert'), '.minimap/\n*.md\n')
  const path = (name: string) => join(home, name).replaceAll('\\', '/')
  const config = [
    '[user]\n\tuseConfigOnly = true',
    '[commit]\n\tgpgSign = true',
    '[gpg]\n\tprogram = gibt-es-nicht',
    `[core]\n\thooksPath = ${path('hooks')}\n\texcludesFile = ${path('ignoriert')}\n\tautocrlf = true\n\tsafecrlf = true`,
    `[init]\n\tdefaultBranch = anders\n\ttemplateDir = ${path('vorlage')}`
  ]
  await writeFile(join(home, '.gitconfig'), `${config.join('\n')}\n`)
}

it('hat genau einen Commit, nichts Offenes und lässt den Heimatordner unberührt', { timeout: 60_000 }, async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandbox-git-')))
  const home = join(temp, 'home')
  await hostileHome(home)
  for (const name of ['HOME', 'USERPROFILE']) vi.stubEnv(name, home)
  const before = await snapshot(home)

  const inherited = Object.entries(process.env).filter(([key]) => !/^(GIT_|XDG_)/i.test(key))
  const env = gitEnvironment({ ...Object.fromEntries(inherited), GIT_CONFIG_NOSYSTEM: '1' })
  const runGit = (args: readonly string[], options: { cwd?: string; timeoutMs: number }) =>
    spawnGit('git', args, { ...options, env })
  const appFiles = {
    file: (...parts: string[]) => absolutePath(join(temp, 'userData', ...parts)),
    info: () => ({ version: '1.0.0' })
  }
  const log = { error: vi.fn() }
  const sandboxes = createSandboxes({
    files: environmentFiles,
    folders: sandboxFolders(),
    git: sandboxGit({ runGit }),
    place: { root: appFiles.file('Sandboxes'), profile: 'profil' },
    setup: () => setupContext(environmentFiles, appFiles),
    setupAllowed: () => true,
    log
  })

  const created = await sandboxes.create()
  expect(log.error.mock.calls).toEqual([])
  if ('reason' in created) throw new Error(created.reason)
  const git = async (...args: string[]) => {
    const run = await runGit(args, { cwd: created.path, timeoutMs: 20_000 })
    expect(run).toMatchObject({ exitCode: 0 })
    return 'stdout' in run ? run.stdout.trim() : ''
  }

  // Mit der Konfiguration des Nutzers gefragt, wie in seinem Terminal.
  expect(await git('status', '--porcelain')).toBe('')
  const marker = await sandboxes.markerOf(created.path)
  expect((await git('log', '--format=%H %an %s')).split('\n')).toEqual([
    `${marker?.firstCommit} Minimap Sandbox-Projekt angelegt`
  ])
  expect(await git('branch', '--show-current')).toBe('main')
  // Alles aus der Einrichtung ist im Commit, die Markierung nicht.
  const committed = (await git('ls-files')).split('\n')
  expect(committed).toEqual(expect.arrayContaining(['AGENTS.md', '.minimap/setup.json']))
  expect(committed).not.toContain('.minimap/sandbox.json')
  // Nur der Ordner der App ist neu, der Heimatordner Byte für Byte wie vorher.
  expect((await readdir(temp)).sort()).toEqual(['home', 'userData'])
  expect(await snapshot(home)).toEqual(before)
})
