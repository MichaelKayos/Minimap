import { describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import type { WorktreeView } from '@src/shared/git/worktrees'
import {
  folderParts,
  limited,
  otherTrees,
  producedFiles,
  sessionBranch
} from '@src/renderer/src/sessions/native-environment'

describe('limited (höchstens vier, der Rest hinter „n weitere anzeigen“)', () => {
  it('kürzt auf vier und zählt den Rest; aufgeklappt alles', () => {
    const items = [1, 2, 3, 4, 5, 6]
    expect(limited(items, false)).toEqual({ shown: [1, 2, 3, 4], more: 2 })
    expect(limited(items, true)).toEqual({ shown: items, more: 2 })
    expect(limited([1, 2, 3, 4], false)).toEqual({ shown: [1, 2, 3, 4], more: 0 })
  })
})

describe('folderParts', () => {
  it('trennt Name und übergeordneten Pfad unter Windows und POSIX', () => {
    expect(folderParts('C:\\Projects\\Minimap')).toEqual({ name: 'Minimap', parent: 'C:\\Projects' })
    expect(folderParts('/home/dev/Notizen/')).toEqual({ name: 'Notizen', parent: '/home/dev' })
    expect(folderParts('/srv')).toEqual({ name: 'srv', parent: '/' })
  })
})

const tree = (path: string, branch: string | null): WorktreeView =>
  ({ path, branch, base: null, owner: 'user', state: null, since: 0 }) as unknown as WorktreeView

describe('otherTrees', () => {
  const trees = [tree('/p/Minimap/.wt/a', 'feature/a'), tree('/p/Minimap/.wt/b', 'feature/b')]
  it('im Hauptordner: alle Worktrees', () => {
    const rows = otherTrees(trees, { folder: '/p/Minimap', root: '/p/Minimap', rootBranch: 'main' }, 'posix')
    expect(rows.map((row) => [row.name, row.branch])).toEqual([
      ['a', 'feature/a'],
      ['b', 'feature/b']
    ])
  })
  it('im Worktree: der Hauptordner zuerst, der eigene Worktree fehlt', () => {
    const rows = otherTrees(trees, { folder: '/p/Minimap/.wt/a', root: '/p/Minimap', rootBranch: 'main' }, 'posix')
    expect(rows.map((row) => [row.name, row.branch])).toEqual([
      ['Minimap', 'main'],
      ['b', 'feature/b']
    ])
  })
  it('ohne Git: keine Zeilen', () => {
    expect(otherTrees([], { folder: '/p/x', root: '/p', rootBranch: null }, 'posix')).toEqual([])
  })
  it('im Unterordner: weder der eigene Hauptordner noch der eigene Worktree gelten als übrig', () => {
    const inRoot = otherTrees(trees, { folder: '/p/Minimap/src', root: '/p/Minimap', rootBranch: 'main' }, 'posix')
    expect(inRoot.map((row) => row.name)).toEqual(['a', 'b'])
    const inTree = otherTrees(
      trees,
      { folder: '/p/Minimap/.wt/a/src', root: '/p/Minimap', rootBranch: 'main' },
      'posix'
    )
    expect(inTree.map((row) => row.name)).toEqual(['Minimap', 'b'])
  })
  it('unter Windows: Trenner und Schreibung zählen nicht', () => {
    const windows = [tree('C:/Projects/Minimap/.wt/a', 'feature/a')]
    const session = { folder: 'c:\\projects\\minimap\\.WT\\A\\src', root: 'C:\\Projects\\Minimap', rootBranch: 'main' }
    expect(otherTrees(windows, session, 'win32').map((row) => row.name)).toEqual(['Minimap'])
  })
})

describe('sessionBranch', () => {
  const trees = [tree('/p/Minimap/.wt/a', 'feature/a'), tree('/p/Minimap/.wt/detached', null)]
  const root = { path: '/p/Minimap', branch: 'main' }
  it('nimmt den tiefsten Ordner, der den der Session enthält', () => {
    expect(sessionBranch('/p/Minimap', trees, root, 'posix')).toBe('main')
    expect(sessionBranch('/p/Minimap/src/app', trees, root, 'posix')).toBe('main')
    expect(sessionBranch('/p/Minimap/.wt/a', trees, root, 'posix')).toBe('feature/a')
    expect(sessionBranch('/p/Minimap/.wt/a/src', trees, root, 'posix')).toBe('feature/a')
  })
  it('ohne Branch, außerhalb oder ohne Ordner: unbekannt', () => {
    expect(sessionBranch('/p/Minimap/.wt/detached/x', trees, root, 'posix')).toBeUndefined()
    expect(sessionBranch('/p/anders', trees, root, 'posix')).toBeUndefined()
    expect(sessionBranch(undefined, trees, root, 'posix')).toBeUndefined()
    expect(sessionBranch('/p/Minimap-alt', trees, root, 'posix')).toBeUndefined()
  })
  it('unter Windows: Trenner und Schreibung zählen nicht', () => {
    const windows = [tree('C:/Projects/Minimap/.wt/a', 'feature/a')]
    const winRoot = { path: 'C:\\Projects\\Minimap', branch: 'main' }
    expect(sessionBranch('c:\\projects\\minimap\\.WT\\a\\src', windows, winRoot, 'win32')).toBe('feature/a')
    expect(sessionBranch('C:/projects/MINIMAP/docs', windows, winRoot, 'win32')).toBe('main')
  })
})

describe('producedFiles (Dateien der Session)', () => {
  const set = parse(nativeChangesResult, {
    cwd: '/p/Minimap/.wt/a',
    partial: false,
    turns: [],
    files: [
      { entry: 'src/alt.ts', state: 'deleted', removed: ['x', 'y'], added: [] },
      { entry: 'src/geändert.ts', state: 'modified', removed: ['a'], added: ['b', 'c'] },
      { entry: 'README.md', state: 'added', removed: [], added: ['# Neu'] },
      { entry: 'bild.png', state: 'unavailable', removed: [], added: [] }
    ].map(({ entry, state, removed, added }) => ({
      entry,
      state,
      sequence: 1,
      origin: 'agent',
      version: 'v',
      before: null,
      after: null,
      hunks: added.length || removed.length ? [{ start: 1, removed, added }] : [],
      actions: []
    }))
  })

  it('zählt Zeilen aus allen Abschnitten', () => {
    const file = set.files[1]!
    const two = {
      ...set,
      files: [
        {
          ...file,
          hunks: [
            { start: 1, removed: ['a'], added: ['b', 'c'] },
            { start: 9, removed: ['d', 'e'], added: [] }
          ]
        }
      ]
    }
    expect(producedFiles(two, '/p/Minimap', 'posix')[0]).toMatchObject({ added: 2, removed: 3 })
  })

  it('ordnet neue, geänderte, gelöschte, nicht verfügbare; gelöschte und nicht verfügbare öffnen nicht', () => {
    const files = producedFiles(set, '/p/Minimap', 'posix')
    expect(files.map((file) => [file.name, file.folder, file.state, file.added, file.removed, file.open])).toEqual([
      ['README.md', '', 'added', 1, 0, '.wt/a/README.md'],
      ['geändert.ts', 'src', 'modified', 2, 1, '.wt/a/src/geändert.ts'],
      ['alt.ts', 'src', 'deleted', 0, 2, undefined],
      ['bild.png', '', 'unavailable', 0, 0, undefined]
    ])
  })

  it('außerhalb der Umgebung und ohne Ergebnis: nichts zu öffnen', () => {
    expect(producedFiles(set, '/anders', 'posix').every((file) => file.open === undefined)).toBe(true)
    expect(producedFiles(undefined, '/p', 'posix')).toEqual([])
  })
})
