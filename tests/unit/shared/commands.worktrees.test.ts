import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import {
  boardNewMenuCommands,
  epicMenuCommands,
  featureMenuCommands,
  folderMenuCommands,
  menuEntries,
  paneMenuCommands,
  sessionMenuCommands,
  shellMenuCommands,
  treeHeadingCommands,
  uiCommands
} from '@src/shared/commands'
import { entryMenuCommands } from '@src/shared/entry-menu-commands'
import { ribbonAreaCommands, ribbonResetCommands, ribbonShowCommands } from '@src/shared/ribbon-menu-commands'
import { studioAddCommands, studioMenuCommands } from '@src/shared/studio/menu-commands'
import { worktreeMenuCommands, type WorktreeMenuState } from '@src/shared/worktree-menu-commands'
import { messagesFor } from '@src/shared/i18n'

const de = messagesFor('de')
const en = messagesFor('en')
const ids = <Id extends string>(entries: { id: Id }[]): Id[] => entries.map(({ id }) => id)

describe('Menü ⋯ eines Worktrees (worktree-management/09, Q30)', () => {
  it('keine Kennung kommt in einer Gruppe des Kerns vor (aus commands.test.ts, erweiterungen/22)', () => {
    const core = [
      ...[appMenuCommands, sessionMenuCommands, treeHeadingCommands, featureMenuCommands, epicMenuCommands],
      ...[paneMenuCommands, shellMenuCommands, folderMenuCommands, boardNewMenuCommands, entryMenuCommands],
      ...[studioMenuCommands, studioAddCommands, ribbonAreaCommands, ribbonShowCommands, ribbonResetCommands],
      uiCommands
    ].flatMap((group) => Object.keys(group))
    expect(Object.keys(worktreeMenuCommands).filter((id) => core.includes(id))).toEqual([])
  })

  const none = { shell: false, merge: false, cleanUp: false, removeEntry: false }
  const all = { shell: true, merge: true, cleanUp: true, removeEntry: true }
  const worktree = (fields: Partial<WorktreeMenuState> = {}): WorktreeMenuState => ({
    host: 'win32',
    missing: false,
    merged: false,
    cleanable: false,
    removable: true,
    folderRemovable: false,
    offers: all,
    ...fields
  })
  const enabled = (state: WorktreeMenuState) =>
    menuEntries(worktreeMenuCommands, de, state, state.host).flatMap(({ id, enabled }) => (enabled ? [id] : []))

  it('Folge wie im Clickdummy, Löschendes zuletzt und gefährlich', () => {
    const entries = menuEntries(worktreeMenuCommands, de, worktree({ folderRemovable: true }), 'win32')
    expect(entries.map(({ label }) => label)).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren',
      'Zusammenführen …',
      'Worktree entfernen …'
    ])
    expect(entries.filter(({ separated }) => separated).map(({ id }) => id)).toEqual([
      'worktree-copy-path',
      'worktree-merge'
    ])
    expect(entries.at(-1)?.danger).toBe(true)
  })

  it('der Dateimanager heißt je System anders', () => {
    const label = (host: WorktreeMenuState['host']) =>
      menuEntries(worktreeMenuCommands, en, worktree({ host }), host)[0]?.label
    expect([label('darwin'), label('win32'), label('linux')]).toEqual([
      'Open in Finder',
      'Open in Explorer',
      'Open in file manager'
    ])
  })

  it('Aufräumen nur zusammengeführt und sauber ohne laufende Session; Zusammenführen nicht mehr danach', () => {
    const shown = (state: WorktreeMenuState) => ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))
    expect(shown(worktree())).not.toContain('worktree-clean-up')
    expect(shown(worktree({ merged: true, cleanUpHeld: true }))).toContain('worktree-clean-up')
    expect(enabled(worktree({ merged: true, cleanUpHeld: true }))).not.toContain('worktree-clean-up')
    expect(enabled(worktree({ merged: true, cleanable: true }))).toEqual([
      'worktree-open-folder',
      'worktree-open-terminal',
      'worktree-copy-path',
      'worktree-clean-up'
    ])
  })

  it('fehlt der Ordner: nur „Pfad kopieren“ und „Eintrag entfernen …“', () => {
    const state = worktree({ missing: true })
    expect(ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))).toEqual([
      'worktree-copy-path',
      'worktree-remove-entry'
    ])
    expect(enabled(state)).toEqual(['worktree-copy-path', 'worktree-remove-entry'])
  })

  it('fehlt der Ordner eines fremd gesperrten Eintrags: kein „Eintrag entfernen …“, wie in der Rückfrage', () => {
    const state = worktree({ missing: true, removable: false })
    expect(ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))).not.toContain('worktree-remove-entry')
  })

  it('was es nicht gibt, fehlt', () => {
    const shown = (state: WorktreeMenuState) => ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))
    expect(shown(worktree({ offers: none, merged: true, cleanable: true }))).toEqual([
      'worktree-open-folder',
      'worktree-copy-path'
    ])
    expect(shown(worktree({ offers: none, missing: true }))).toEqual(['worktree-copy-path'])
  })

  it('„Worktree entfernen …“ (worktree-management/17): nur, wenn es geht oder ein Wort sagt, was es hält; nie stumm gesperrt', () => {
    const shown = (state: WorktreeMenuState) => ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))
    // Offene Änderungen, ohne Branch, zusammengeführt auf der Basis: gar nicht.
    expect(shown(worktree())).not.toContain('worktree-remove')
    expect(shown(worktree({ merged: true }))).not.toContain('worktree-remove')
    expect(shown(worktree({ missing: true, folderRemovable: true }))).not.toContain('worktree-remove')
    expect(enabled(worktree({ folderRemovable: true }))).toContain('worktree-remove')
    expect(shown(worktree({ removeHeld: true }))).toContain('worktree-remove')
    expect(enabled(worktree({ removeHeld: true }))).not.toContain('worktree-remove')
    const entry = menuEntries(worktreeMenuCommands, en, worktree({ folderRemovable: true }), 'win32').find(
      ({ id }) => id === 'worktree-remove'
    )
    expect(entry).toMatchObject({ label: 'Remove worktree …', danger: true })
  })

  it('zusammengeführt neben der Basis: statt „Aufräumen“ „Worktree entfernen …“ (Q39)', () => {
    const state = worktree({ merged: true, folderRemovable: true })
    const entries = ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))
    expect(entries).not.toContain('worktree-clean-up')
    expect(enabled(state)).toContain('worktree-remove')
  })

  it('„Vorbereiten“ nur bei „nicht vorbereitet“ mit Ordner, gesperrt, solange etwas ihn hält (worktree-management/20)', () => {
    expect(ids(menuEntries(worktreeMenuCommands, de, worktree(), 'win32'))).not.toContain('worktree-prepare')
    expect(
      ids(menuEntries(worktreeMenuCommands, de, worktree({ missing: true, unprepared: true }), 'win32'))
    ).not.toContain('worktree-prepare')
    const entries = menuEntries(worktreeMenuCommands, de, worktree({ unprepared: true, preparable: true }), 'win32')
    expect(entries.map(({ label }) => label)).toContain('Vorbereiten')
    expect(enabled(worktree({ unprepared: true, preparable: true }))).toContain('worktree-prepare')
    expect(enabled(worktree({ unprepared: true, preparable: false }))).not.toContain('worktree-prepare')
    expect(
      menuEntries(worktreeMenuCommands, en, worktree({ unprepared: true }), 'win32').map(({ label }) => label)
    ).toContain('Prepare')
  })
})
