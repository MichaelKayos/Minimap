import { describe, expect, it } from 'vitest'
import {
  dropInNames,
  localSettingsFolders,
  mergeManagedFiles,
  pickManaged
} from '../../../src/shared/claude/claude-settings'
import { decidePaste, fileUrls } from '../../../src/shared/contract/clipboard'
import { branchFromHead, gitdirTarget, locateGit, repositoryRootOf } from '../../../src/shared/git/git-location'

/** Pfade mit `/`, genug für die Fälle hier. */
const posix = {
  join: (...parts: string[]) => parts.join('/').replace(/\/+/g, '/'),
  resolve: (base: string, target: string) => (target.startsWith('/') ? target : `${base}/${target}`),
  dirname: (p: string) => p.slice(0, Math.max(p.lastIndexOf('/'), 1)) || '/'
}

const HASH = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'

describe('branchFromHead', () => {
  it.each([
    ['ref: refs/heads/main\n', 'main'],
    ['ref: refs/heads/feature/x', 'feature/x'],
    ['ref:refs/remotes/origin/x', 'refs/remotes/origin/x'],
    ['ref: refs/heads/', undefined],
    [`${HASH}\n`, 'a1b2c3d'],
    ['kein Hash', undefined],
    ['  \n', undefined]
  ])('%j -> %s', (text, expected) => expect(branchFromHead(text)).toBe(expected))
})

describe('gitdirTarget', () => {
  it.each([
    ['gitdir: ../x/.git/worktrees/w\n', '../x/.git/worktrees/w'],
    ['gitdir:\t/abs \r\n', '/abs'],
    ['gitdir:\n', undefined],
    ['nichts', undefined]
  ])('%j -> %s', (text, expected) => expect(gitdirTarget(text)).toBe(expected))
})

describe('locateGit und repositoryRootOf', () => {
  const files = (entries: Record<string, string | null>) => ({
    kind: async (p: string) =>
      p in entries ? (entries[p] === null ? ('directory' as const) : ('file' as const)) : undefined,
    readText: async (p: string) => entries[p] ?? undefined
  })

  it('findet den nächsten Ordner mit .git, von unten nach oben', async () => {
    const found = await locateGit('/r/a/b', files({ '/r/.git': null }), posix)
    expect(found).toEqual({ folder: '/r', gitDir: '/r/.git' })
    expect(await locateGit('/r/a', files({}), posix)).toBeUndefined()
  })

  it('folgt einer .git-Datei und kennt die Wurzel des Haupt-Checkouts im Worktree', async () => {
    const found = await locateGit('/w/sub', files({ '/w/.git': 'gitdir: /main/.git/worktrees/w\n' }), posix)
    expect(found).toEqual({ folder: '/w', gitDir: '/main/.git/worktrees/w' })
    expect(repositoryRootOf(found!, '/')).toBe('/main')
    expect(repositoryRootOf({ folder: '/r', gitDir: '/r/.git' }, '/')).toBe('/r')
    expect(repositoryRootOf({ folder: '/r', gitDir: undefined }, '/')).toBe('/r')
    expect(repositoryRootOf({ folder: 'C:\\w', gitDir: 'C:\\m\\.git\\worktrees\\w' }, '\\')).toBe('C:\\m')
  })
})

describe('Einstellungen mischen', () => {
  it('nimmt aus den Ergänzungen nur sichtbare .json, nach Namen', () => {
    expect(dropInNames(['b.json', '.a.json', 'a.json', 'x.txt'])).toEqual(['a.json', 'b.json'])
  })

  it('lässt spätere Dateien frühere ersetzen, env, permissions und modelSettings ergänzen sich', () => {
    expect(
      mergeManagedFiles([
        { model: 'a', env: { X: '1', Y: '1' }, permissions: { allow: ['p'] } },
        { model: 'b', env: { Y: '2' } }
      ])
    ).toEqual({ model: 'b', env: { X: '1', Y: '2' }, permissions: { allow: ['p'] }, modelSettings: {} })
    expect(mergeManagedFiles([])).toEqual({})
  })

  it('nimmt die Vorgaben vom Server, sonst die der Dateien', async () => {
    const files = async () => ({ from: 'files' })
    expect(await pickManaged({ from: 'remote' }, files)).toEqual({ from: 'remote' })
    expect(await pickManaged({}, files)).toEqual({ from: 'files' })
  })

  it.each([
    ['/r/sub', '/r', '/home/u', ['/r', '/r/sub']],
    ['/r', '/r', '/home/u', ['/r']],
    ['/home/u/sub', '/home/u', '/home/u', ['/home/u/sub']],
    ['/x', undefined, '/home/u', ['/x']]
  ])('Ordner der lokalen Datei: %s', (start, root, home, expected) =>
    expect(localSettingsFolders(start, root, home)).toEqual(expected)
  )
})

describe('Was Strg+V einfügt', () => {
  const toPath = (url: string): string | undefined => (url.includes('bad') ? undefined : url.slice('file://'.length))

  it('nimmt Text vor Bild vor Dateien', () => {
    expect(decidePaste({ text: 't', hasImage: true, uriLists: ['file:///a'] }, toPath)).toEqual({
      kind: 'text',
      text: 't'
    })
    expect(decidePaste({ text: '', hasImage: true, uriLists: ['file:///a'] }, toPath)).toEqual({ kind: 'image' })
    expect(
      decidePaste(
        { text: '', hasImage: false, uriLists: ['# c\r\nfile:///a\r\nfile:///bad\r\nhttps://x/\r\n', 'file:///b'] },
        toPath
      )
    ).toEqual({ kind: 'files', paths: ['/a', '/b'] })
    expect(decidePaste({ text: '', hasImage: false, uriLists: ['https://x/'] }, toPath)).toEqual({ kind: 'nothing' })
  })

  it('liest je Zeile eine file:-Adresse', () => {
    expect(fileUrls('#x\nfile:///a\r\n  file:///b  \nhttp://c')).toEqual(['file:///a', 'file:///b'])
  })
})
