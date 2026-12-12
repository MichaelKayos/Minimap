import { beforeEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  cappedList,
  committedRows,
  fileTarget,
  headFacts,
  shortHash,
  uncommittedRows
} from '@src/renderer/src/sessions/worktree-details'
import type { WorktreeDetails } from '@src/shared/git/worktree-details'

beforeEach(() => setLanguage('de'))

describe('Wohin ein Klick auf eine Datei führt (worktree-management/16)', () => {
  const file = { path: 'src/a b.ts', change: 'modified' as const }

  it('im Hauptordner in die Vorschau', () => {
    expect(fileTarget('/repo', null, file, 'posix')).toEqual({ kind: 'preview', entry: 'src/a b.ts' })
  })

  it('in einem Worktree in der Umgebung in die Vorschau, als Eintrag der Umgebung', () => {
    expect(fileTarget('/repo', '/repo/.claude/worktrees/x', file, 'posix')).toEqual({
      kind: 'preview',
      entry: '.claude/worktrees/x/src/a b.ts'
    })
    expect(fileTarget('C:\\repo', 'C:/repo/wt', file, 'win32')).toEqual({ kind: 'preview', entry: 'wt/src/a b.ts' })
  })

  it('in einem Worktree neben dem Ordner: ein Dokument mit dem Programm des Systems', () => {
    expect(fileTarget('/repo', '/repo.worktrees/x', { path: 'docs/a b.md', change: 'modified' }, 'posix')).toEqual({
      kind: 'system',
      worktree: '/repo.worktrees/x',
      file: 'docs/a b.md'
    })
  })

  it('in einem Worktree neben dem Ordner: Programmcode nur lesend in der Vorschau, nie mit einem Programm', () => {
    for (const path of ['src/a b.ts', 'App.vue', 'skript.py', 'start.cmd', 'Makefile']) {
      expect(fileTarget('/repo', '/repo.worktrees/x', { path, change: 'modified' }, 'posix')).toEqual({
        kind: 'worktree',
        worktree: '/repo.worktrees/x',
        file: path
      })
    }
  })

  it('eine gelöschte Datei und ein neuer Ordner öffnen nichts', () => {
    expect(fileTarget('/repo', null, { path: 'weg.txt', change: 'deleted' }, 'posix')).toBeUndefined()
    expect(fileTarget('/repo', null, { path: 'neu/', change: 'untracked' }, 'posix')).toBeUndefined()
  })
})

describe('Zeilen der Dateien', () => {
  const place = { environmentPath: '/repo', worktree: null, platform: 'posix' as const }

  it('committet: Art als Wort, Zeilen oder binär, alter Pfad bei Umbenennung', () => {
    const rows = committedRows(
      [
        { path: 'b.md', from: 'a.md', change: 'renamed', added: 1, deleted: 2 },
        { path: 'bild.png', from: null, change: 'added', added: null, deleted: null }
      ],
      place
    )
    expect(rows.map(({ path, from, word, lines }) => ({ path, from, word, lines }))).toEqual([
      { path: 'b.md', from: 'a.md', word: 'umbenannt', lines: { added: 1, deleted: 2 } },
      { path: 'bild.png', from: null, word: 'neu', lines: 'binary' }
    ])
  })

  it('offen: Art und Vormerkung als Wort, ohne Zeilen', () => {
    const rows = uncommittedRows(
      [
        { path: 'a.txt', from: null, change: 'modified', staging: 'partly' },
        { path: 'neu.txt', from: null, change: 'untracked', staging: 'unstaged' },
        { path: 'k.txt', from: null, change: 'conflict', staging: 'unstaged' }
      ],
      place
    )
    expect(rows.map(({ word, staging, lines }) => [word, staging, lines])).toEqual([
      ['geändert', 'teils vorgemerkt', undefined],
      ['nicht verfolgt', '', undefined],
      ['Konflikt', '', undefined]
    ])
  })
})

describe('Lange Listen', () => {
  const list = Array.from({ length: 30 }, (_, index) => index)

  it('zeigen zuerst einen Teil, aufgeklappt alle gelesenen', () => {
    expect(cappedList(list, { total: 30, cap: 20, expanded: false })).toMatchObject({ more: 10, beyond: 0 })
    expect(cappedList(list, { total: 30, cap: 20, expanded: true })).toMatchObject({ more: 0, beyond: 0 })
  })

  it('nennen, was über der Grenze des Hauptprozesses liegt, erst nach dem Aufklappen', () => {
    expect(cappedList(list, { total: 130, cap: 20, expanded: false })).toMatchObject({ more: 10, beyond: 0 })
    expect(cappedList(list, { total: 130, cap: 20, expanded: true })).toMatchObject({ more: 0, beyond: 100 })
  })
})

describe('Angaben im Kopf', () => {
  const details: WorktreeDetails = {
    head: 'f7bf1b0b61470349f2b79768c434b663fef501f8',
    locked: true,
    ahead: 2,
    behind: 3,
    commits: [{ hash: 'f7bf1b0b61470349f2b79768c434b663fef501f8', author: 'Ada', time: 1_000, subject: 's' }],
    files: [],
    fileCount: 0,
    uncommitted: []
  }

  it('Commit kurz, Zeit des neuesten Commits, zurück und gesperrt als Wort', () => {
    expect(shortHash(details.head!)).toBe('f7bf1b0b')
    expect(headFacts(details)).toEqual({
      head: 'f7bf1b0b',
      lastCommit: 1_000,
      behind: '3 Commits zurück',
      locked: 'gesperrt'
    })
  })

  it('ohne Commits keine Zeit, nichts zurück und ungesperrt ohne Wort', () => {
    expect(headFacts({ ...details, commits: [], behind: 0, locked: false })).toEqual({
      head: 'f7bf1b0b',
      lastCommit: undefined,
      behind: '',
      locked: ''
    })
  })
})
