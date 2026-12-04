import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { nodeGitFiles, readGitBranch, type GitFiles } from './branch'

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
    expect(
      await read(root, { [at('.git')]: null, [at('.git', 'HEAD')]: 'ref: refs/heads/main\n' })
    ).toBe('main')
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
    expect(await read(root, { [at('.git')]: null, [at('.git', 'HEAD')]: `${HASH}\n` })).toBe(
      'a1b2c3d'
    )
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
