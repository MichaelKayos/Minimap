import { describe, expect, it } from 'vitest'
import {
  normalizeStashMessage,
  sessionsGuardText,
  stashBranchLabel,
  stashFileRows,
  stashLabel,
  stashOutcomeText
} from '@src/renderer/src/git-bar/stash-rows'
import type { FolderSession } from '@src/shared/git/main-folder-sessions'
import type { Stash, StashFile } from '@src/shared/git/stashes'
import { sid } from '@tests/fakes/session-id'

const HASH = 'a'.repeat(40)
const UNTRACKED = 'b'.repeat(40)

const stash = (rest: Partial<Stash> = {}): Stash => ({
  index: 0,
  hash: HASH,
  untracked: null,
  branch: 'main',
  message: 'WIP sichern',
  time: 1_700_000_000_000,
  ...rest
})

const file = (path: string, rest: Partial<StashFile> = {}): StashFile => ({
  path,
  from: null,
  change: 'modified',
  added: 2,
  deleted: 1,
  untracked: false,
  ...rest
})

describe('Stashes in der Git-Leiste (git-integration/10)', () => {
  it('zeigt die eigene Nachricht, sonst WIP mit oder ohne Branch', () => {
    expect(stashLabel(stash({ message: 'Halb fertig' }))).toBe('Halb fertig')
    expect(stashLabel(stash({ message: null, branch: 'feature/x' }))).toBe('WIP auf feature/x')
    expect(stashLabel(stash({ message: '   ', branch: 'main' }))).toBe('WIP auf main')
    expect(stashLabel(stash({ message: null, branch: null }))).toBe('WIP')
  })

  it('nennt den Branch oder losgelöst ohne Branch', () => {
    expect(stashBranchLabel(stash({ branch: 'feature/stashes' }))).toBe('feature/stashes')
    expect(stashBranchLabel(stash({ branch: null }))).toBe('losgelöst')
  })

  it('baut Datei-Zeilen für verfolgte und nicht verfolgte Dateien mit dem passenden Diff-Commit', () => {
    const rows = stashFileRows(stash({ index: 2, hash: HASH, untracked: UNTRACKED }), [
      file('src/app.ts', { change: 'renamed', from: 'src/old.ts', added: 5, deleted: 3, untracked: false }),
      file('neu/datei.md', { change: 'added', added: 10, deleted: 0, untracked: true })
    ])
    expect(rows).toEqual([
      {
        key: `${HASH}:t:src/app.ts`,
        path: 'src/app.ts',
        folder: 'src',
        name: 'app.ts',
        change: 'renamed',
        lines: { added: 5, deleted: 3 },
        target: { kind: 'stash', index: 2, hash: HASH, path: 'src/app.ts', from: 'src/old.ts' }
      },
      {
        key: `${HASH}:u:neu/datei.md`,
        path: 'neu/datei.md',
        folder: 'neu',
        name: 'datei.md',
        change: 'added',
        lines: { added: 10, deleted: 0 },
        target: { kind: 'stash', index: 2, hash: UNTRACKED, path: 'neu/datei.md', from: null }
      }
    ])
  })

  it('nennt laufende Sessions im Ordner mit Namen und Ersatz für unbenannte (I4)', () => {
    const sessions: FolderSession[] = [
      { id: sid('s1'), title: 'Leiste bauen', status: 'running' },
      { id: sid('s2'), title: null, status: 'running' }
    ]
    expect(sessionsGuardText([sessions[0]!])).toBe('1 Session arbeitet in diesem Ordner: Leiste bauen')
    expect(sessionsGuardText(sessions)).toBe('2 Sessions arbeiten in diesem Ordner: Leiste bauen, Unbenannte Session')
  })

  it('übersetzt den Grund eines Scheiterns als Wort und kürzt leere Nachrichten weg', () => {
    expect(stashOutcomeText('conflict')).toBe('Stash: Konflikte')
    expect(stashOutcomeText('failed')).toBe('Stash: Fehlgeschlagen')
    expect(normalizeStashMessage('  Vor Wechsel  ')).toBe('Vor Wechsel')
    expect(normalizeStashMessage('   ')).toBeUndefined()
  })
})
