import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { claudeData } from '@src/main/adapters/claude-data'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import type { GitFiles } from '@src/main/ports/git-files'
import { locateGit } from '@src/shared/git/git-location'
import { readGitBranch } from '@src/main/git/branch'
import { fakeFileWatcher } from '../../../fakes/file-watcher'

/** Ein Dateisystem im Speicher. Ein Ordner steht als `null`. */
function fakeFiles(entries: Record<string, string | null>, paths: path.PlatformPath): GitFiles {
  const map = new Map(Object.entries(entries).map(([key, value]) => [paths.normalize(key), value]))
  return {
    kind: async (entry) => {
      const value = map.get(paths.normalize(entry))
      return value === undefined ? undefined : value === null ? 'directory' : 'file'
    },
    readText: async (file) => map.get(paths.normalize(file)) ?? undefined
  }
}

const HASH = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'

const flavors = [
  { name: 'macOS', paths: path.posix, root: '/Users/me/projekt' },
  { name: 'Windows', paths: path.win32, root: 'C:\\Users\\me\\projekt' }
] as const

describe.each(flavors)('readGitBranch unter $name-Pfaden', ({ paths, root }) => {
  const at = (...parts: string[]): string => paths.join(root, ...parts)
  const read = (start: string, entries: Record<string, string | null>): Promise<string | undefined> =>
    readGitBranch(start, fakeFiles(entries, paths), paths)

  it('liest den Branch an der Wurzel des Repos', async () => {
    expect(await read(root, { [at('.git')]: null, [at('.git', 'HEAD')]: 'ref: refs/heads/main\n' })).toBe('main')
  })

  it('zeigt Branch-Namen mit Schrägstrich vollständig', async () => {
    expect(
      await read(root, {
        [at('.git')]: null,
        [at('.git', 'HEAD')]: 'ref: refs/heads/codex/windows-diagnostics\n'
      })
    ).toBe('codex/windows-diagnostics')
  })

  it('sucht von einem Unterordner aus nach oben', async () => {
    expect(
      await read(at('src', 'deep'), {
        [at('.git')]: null,
        [at('.git', 'HEAD')]: 'ref: refs/heads/main\n'
      })
    ).toBe('main')
  })

  it('löst einen Worktree auf, bei dem .git eine Datei ist', async () => {
    const worktree = at('..', 'main-repo', '.git', 'worktrees', 'feature')
    expect(
      await read(root, {
        [at('.git')]: `gitdir: ${worktree}\n`,
        [paths.join(worktree, 'HEAD')]: 'ref: refs/heads/feature\n'
      })
    ).toBe('feature')
  })

  it('löst einen relativen Verweis auf', async () => {
    expect(
      await read(root, {
        [at('.git')]: 'gitdir: ../modules/sub\n',
        [at('..', 'modules', 'sub', 'HEAD')]: 'ref: refs/heads/dev\n'
      })
    ).toBe('dev')
  })

  it('zeigt bei detached HEAD den kurzen Hash', async () => {
    expect(await read(root, { [at('.git')]: null, [at('.git', 'HEAD')]: `${HASH}\n` })).toBe('a1b2c3d')
  })

  it('zeigt nichts ohne Repo', async () => {
    expect(await read(root, {})).toBeUndefined()
  })

  it('zeigt nichts bei kaputtem oder fehlendem HEAD', async () => {
    expect(await read(root, { [at('.git')]: null })).toBeUndefined()
    expect(await read(root, { [at('.git')]: null, [at('.git', 'HEAD')]: 'Müll' })).toBeUndefined()
    expect(await read(root, { [at('.git')]: 'kaputt' })).toBeUndefined()
    expect(await read(root, { [at('.git')]: 'gitdir: /gibt/es/nicht' })).toBeUndefined()
  })

  it('zeigt nichts, wenn das Lesen wirft', async () => {
    const files: GitFiles = {
      kind: async () => {
        throw new Error('EACCES')
      },
      readText: async () => undefined
    }
    expect(await readGitBranch(root, files, paths)).toBeUndefined()
  })
})

describe('readGitBranch auf der Festplatte', () => {
  it('liest einen echten Ordner', async () => {
    const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'minimap-branch-')))
    try {
      await mkdir(path.join(dir, '.git'))
      await mkdir(path.join(dir, 'sub'))
      await writeFile(path.join(dir, '.git', 'HEAD'), 'ref: refs/heads/main\n')
      expect(await readGitBranch(path.join(dir, 'sub'), nodeGitFiles)).toBe('main')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

/**
 * `.git`-Dateien liest eine Stelle (`locateGit`) für den Branch und für die
 * Wurzel des Repositorys in den Einstellungen von Claude (`claudeDefaults`).
 */
describe('readGitBranch und claudeDefaults lesen eine .git-Datei gleich', () => {
  async function worktreeWith(content: (gitDir: string) => string) {
    const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'minimap-gitdir-')))
    const repository = path.join(dir, 'repo')
    const gitDir = path.join(repository, '.git', 'worktrees', 'wt')
    const worktree = path.join(dir, 'worktree')
    const start = path.join(worktree, 'app')
    await mkdir(gitDir, { recursive: true })
    await mkdir(start, { recursive: true })
    await writeFile(path.join(gitDir, 'HEAD'), 'ref: refs/heads/zweig\n')
    await writeFile(path.join(worktree, '.git'), content(gitDir))
    // Je eine lokale Einstellungsdatei an der Wurzel des Haupt-Checkouts und im Worktree.
    for (const [folder, model] of [
      [repository, 'haupt'],
      [worktree, 'worktree']
    ] as const) {
      await mkdir(path.join(folder, '.claude'), { recursive: true })
      await writeFile(path.join(folder, '.claude', 'settings.local.json'), JSON.stringify({ model }))
    }
    return { dir, repository, gitDir, worktree, start }
  }

  /** Das Model aus den Einstellungen; der Benutzerordner liegt im Temp-Ordner. */
  const settingsModel = async (dir: string, start: string): Promise<string | undefined> => {
    const places = {
      claudeDir: () => path.join(dir, 'claude'),
      managedSettingsDir: () => path.join(dir, 'managed'),
      readsLocalSettingsAtRepositoryRoot: true,
      desktopSessionsDirs: () => []
    }
    const data = claudeData(
      places,
      { error: () => undefined, warn: () => undefined, info: () => undefined, debug: () => undefined },
      fakeFileWatcher()
    )
    return (await data.claudeDefaults(start, {})).model
  }

  it('folgt „gitdir:“ mit Pfad in derselben Zeile, auch mit CRLF', async () => {
    const at = await worktreeWith((gitDir) => `gitdir: ${gitDir}\r\n`)
    try {
      expect((await locateGit(at.start, nodeGitFiles, path))?.gitDir).toBe(at.gitDir)
      expect(await readGitBranch(at.start, nodeGitFiles)).toBe('zweig')
      // Die Wurzel ist die des Haupt-Checkouts.
      expect(await settingsModel(at.dir, at.start)).toBe('haupt')
    } finally {
      await rm(at.dir, { recursive: true, force: true })
    }
  })

  it('folgt keinem Ziel, wenn nach „gitdir:“ gleich das Zeilenende steht', async () => {
    const at = await worktreeWith((gitDir) => `gitdir:\n${gitDir}\n`)
    try {
      expect(await locateGit(at.start, nodeGitFiles, path)).toEqual({ folder: at.worktree, gitDir: undefined })
      expect(await readGitBranch(at.start, nodeGitFiles)).toBeUndefined()
      // Die Wurzel ist der Worktree selbst. Früher las settings.ts mit `\s*` die
      // nächste Zeile als Ziel und nahm das Haupt-Repository.
      expect(await settingsModel(at.dir, at.start)).toBe('worktree')
    } finally {
      await rm(at.dir, { recursive: true, force: true })
    }
  })
})
