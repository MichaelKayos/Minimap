import { describe, expect, it } from 'vitest'
import { appMenuCommands, type AppMenuState } from '../../../src/shared/app-menu-commands'
import {
  ariaKeys,
  commandKeys,
  epicMenuCommands,
  featureMenuCommands,
  keyLabel,
  menuEntries,
  paneMenuCommands,
  sessionMenuCommands,
  treeHeadingCommands,
  uiCommands,
  worktreeMenuCommands,
  type Command,
  type SessionMenuState,
  type TreeHeadingState,
  type WorktreeMenuState
} from '../../../src/shared/commands'
import { entryMenuCommands } from '../../../src/shared/entry-menu-commands'
import { messagesFor } from '../../../src/shared/i18n'

const de = messagesFor('de')
const en = messagesFor('en')

const session = (fields: Partial<SessionMenuState> = {}): SessionMenuState => ({
  place: 'tree',
  openable: true,
  canOpenBeside: true,
  renameBlocked: undefined,
  ended: false,
  resuming: false,
  startBlocked: undefined,
  stop: {},
  stopping: false,
  ticket: false,
  ...fields
})
const ids = <Id extends string>(entries: { id: Id }[]): Id[] => entries.map(({ id }) => id)

describe('Befehls-Register (technik/140)', () => {
  it('jede Kennung kommt in allen Gruppen nur einmal vor', () => {
    const groups = [
      appMenuCommands,
      sessionMenuCommands,
      treeHeadingCommands,
      featureMenuCommands,
      epicMenuCommands,
      paneMenuCommands,
      worktreeMenuCommands,
      entryMenuCommands,
      uiCommands
    ]
    const all = groups.flatMap((group) => Object.keys(group))
    expect(new Set(all).size).toBe(all.length)
  })

  it('das Menü einer Session: im Baum alle Einträge, auf der Kachel nur, was sie ausführt', () => {
    expect(ids(menuEntries(sessionMenuCommands, de, session(), 'win32'))).toEqual([
      'session-open',
      'session-beside',
      'session-rename',
      'session-archive',
      'session-stop'
    ])
    expect(menuEntries(sessionMenuCommands, de, session(), 'win32').map(({ label }) => label)).toEqual([
      'Öffnen',
      'Daneben öffnen',
      'Umbenennen …',
      'Archivieren',
      'Beenden …'
    ])
    expect(ids(menuEntries(sessionMenuCommands, de, session({ place: 'tile' }), 'win32'))).toEqual([
      'session-open',
      'session-rename',
      'session-stop'
    ])
    // Auf der Kachel fehlt „Beenden …“, wenn es nichts zu beenden gibt; im Baum steht es gesperrt.
    expect(
      ids(menuEntries(sessionMenuCommands, de, session({ place: 'tile', stop: undefined, openable: false }), 'win32'))
    ).toEqual(['session-rename'])
    const tree = menuEntries(sessionMenuCommands, de, session({ stop: undefined, ticket: true }), 'win32')
    expect(ids(tree)).toContain('session-ticket')
    expect(tree.find(({ id }) => id === 'session-stop')).toMatchObject({
      enabled: false,
      danger: true,
      separated: true
    })
  })

  it('das ⋯-Menü eines Feldes: Session zuerst, dann Teilen mit Kürzel, Schließen nur bei mehreren Feldern (app-rahmen/38)', () => {
    const pane = {
      inPane: true,
      session: true,
      renameBlocked: undefined,
      stoppable: true,
      stopping: false,
      popup: true,
      closable: false,
      maximized: false
    }
    const entries = menuEntries(paneMenuCommands, de, pane, 'win32')
    expect(ids(entries)).toEqual(['pane-rename', 'pane-stop', 'pane-beside', 'pane-split-right', 'pane-split-down'])
    expect(entries.map(({ separated }) => separated)).toEqual([false, false, true, false, false])
    expect(entries.find(({ id }) => id === 'pane-split-right')?.keys).toBe('Control+Shift+D')
    expect(menuEntries(paneMenuCommands, de, pane, 'darwin').find(({ id }) => id === 'pane-split-down')?.keys).toBe(
      'Command+Shift+U'
    )
    // Das leere Feld: nur Teilen, ohne Strich davor; mit mehreren Feldern auch Schließen.
    const empty = { ...pane, session: false, stoppable: false, popup: false, closable: true }
    expect(ids(menuEntries(paneMenuCommands, de, empty, 'win32'))).toEqual([
      'pane-split-right',
      'pane-split-down',
      'pane-maximize',
      'pane-close'
    ])
    expect(
      menuEntries(paneMenuCommands, de, { ...empty, maximized: true }, 'win32').find(({ id }) => id === 'pane-maximize')
    ).toMatchObject({ label: de.environment.pane.restore, keys: 'Control+Shift+M' })
    // Außerhalb der Anordnung nur, was die Session kann.
    expect(ids(menuEntries(paneMenuCommands, de, { ...pane, inPane: false, closable: true }, 'win32'))).toEqual([
      'pane-rename',
      'pane-stop'
    ])
  })

  it('eine beendete Session bietet „Fortsetzen“ statt „Beenden …“, gesperrt mit Grund, solange Claude Code fehlt', () => {
    const ended = menuEntries(
      sessionMenuCommands,
      de,
      session({ ended: true, startBlocked: 'Claude Code fehlt.' }),
      'win32'
    )
    expect(ids(ended)).not.toContain('session-stop')
    expect(ended.find(({ id }) => id === 'session-resume')).toMatchObject({
      enabled: false,
      reason: 'Claude Code fehlt.'
    })
    const resuming = menuEntries(sessionMenuCommands, de, session({ ended: true, resuming: true }), 'win32')
    expect(resuming.find(({ id }) => id === 'session-resume')?.enabled).toBe(false)
  })

  it('ohne Tooltip nennt der Eintrag den Grund der Sperre', () => {
    const [, rename] = menuEntries(
      sessionMenuCommands,
      de,
      session({ place: 'tile', renameBlocked: 'Im Terminal /rename tippen.' }),
      'win32'
    )
    expect(rename).toMatchObject({
      id: 'session-rename',
      label: 'Umbenennen …',
      plainLabel: 'Umbenennen: Im Terminal /rename tippen.',
      enabled: false
    })
    const stop = menuEntries(
      sessionMenuCommands,
      de,
      session({ place: 'tile', stop: { blocked: 'Erst übernehmen, dann beenden' } }),
      'win32'
    ).at(-1)
    expect(stop?.plainLabel).toBe('Erst übernehmen, dann beenden')
  })

  it('Überschriften im Baum: Ordner, Ticket und andere, ein Strich nur zwischen Einträgen', () => {
    const heading = (fields: Partial<TreeHeadingState>): TreeHeadingState => ({
      kind: 'other',
      expanded: true,
      searching: false,
      count: 2,
      archiving: false,
      startBlocked: undefined,
      ...fields
    })
    expect(menuEntries(treeHeadingCommands, de, heading({}), 'win32')).toMatchObject([
      { id: 'tree-toggle', label: 'Zuklappen', separated: false }
    ])
    expect(ids(menuEntries(treeHeadingCommands, de, heading({ kind: 'fold' }), 'win32'))).toEqual([
      'tree-archive-all',
      'tree-toggle'
    ])
    expect(menuEntries(treeHeadingCommands, de, heading({ kind: 'fold' }), 'win32')[0]?.label).toBe(
      'Alle 2 archivieren'
    )
    expect(ids(menuEntries(treeHeadingCommands, de, heading({ kind: 'ticket' }), 'win32'))).toEqual([
      'ticket-open',
      'ticket-new-session',
      'tree-toggle'
    ])
    expect(menuEntries(treeHeadingCommands, de, heading({ searching: true }), 'win32')[0]?.enabled).toBe(false)
  })

  it('Features und Epics', () => {
    expect(
      ids(
        menuEntries(featureMenuCommands, de, { configured: true, startBlocked: undefined, inOpenEpic: true }, 'win32')
      )
    ).toEqual(['feature-open', 'feature-start-session', 'feature-edit', 'feature-epic', 'feature-remove-from-epic'])
    expect(
      menuEntries(
        featureMenuCommands,
        de,
        { configured: false, startBlocked: undefined, inOpenEpic: false },
        'win32'
      ).map(({ enabled }) => enabled)
    ).toEqual([true, false, true, false])
    expect(ids(menuEntries(epicMenuCommands, en, { configured: true, listed: false }, 'win32'))).toEqual([
      'epic-open',
      'epic-register'
    ])
    expect(ids(menuEntries(epicMenuCommands, en, { configured: true, listed: true }, 'win32'))).toEqual([
      'epic-open',
      'epic-new-feature',
      'epic-assign',
      'epic-edit',
      'epic-delete'
    ])
  })

  it('Kürzel je System, für Tooltip und `aria-keyshortcuts`', () => {
    const appKeys = (host: 'darwin' | 'win32', id: keyof typeof appMenuCommands): string => {
      const command: Command<AppMenuState> = appMenuCommands[id]
      return command.keys?.(host) ?? ''
    }
    expect(keyLabel(appKeys('win32', 'go-backToGrid'))).toBe('Ctrl+Shift+G')
    expect(keyLabel(appKeys('darwin', 'go-backToGrid'))).toBe('Cmd+Shift+G')
    expect(ariaKeys(appKeys('darwin', 'go-explorer'))).toBe('Meta+Shift+E')
    expect(ariaKeys(commandKeys('darwin', 'sessions-search'))).toBe('Meta+F')
    expect(ariaKeys(commandKeys('linux', 'sessions-search'))).toBe('Control+F')
    expect(keyLabel(commandKeys('win32', 'history-back'))).toBe('Alt+←')
    expect(ariaKeys(commandKeys('win32', 'history-forward'))).toBe('Alt+ArrowRight')
    expect(keyLabel(commandKeys('darwin', 'history-back'))).toBe('Cmd+[')
    expect(commandKeys('win32', 'board-new-ticket')).toBe('N')
  })
})

describe('Menü ⋯ eines Worktrees (worktree-management/09, Q30)', () => {
  const none = { shell: false, merge: false, cleanUp: false, removeEntry: false }
  const all = { shell: true, merge: true, cleanUp: true, removeEntry: true }
  const worktree = (fields: Partial<WorktreeMenuState> = {}): WorktreeMenuState => ({
    host: 'win32',
    missing: false,
    merged: false,
    cleanable: false,
    removable: true,
    offers: all,
    ...fields
  })
  const enabled = (state: WorktreeMenuState) =>
    menuEntries(worktreeMenuCommands, de, state, state.host).flatMap(({ id, enabled }) => (enabled ? [id] : []))

  it('Folge wie im Clickdummy, „Aufräumen“ zuletzt und gefährlich', () => {
    const entries = menuEntries(worktreeMenuCommands, de, worktree(), 'win32')
    expect(entries.map(({ label }) => label)).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren',
      'Zusammenführen …',
      'Aufräumen'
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
    expect(enabled(worktree())).not.toContain('worktree-clean-up')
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
      'worktree-open-folder',
      'worktree-open-terminal',
      'worktree-copy-path',
      'worktree-merge',
      'worktree-remove-entry'
    ])
    expect(enabled(state)).toEqual(['worktree-copy-path', 'worktree-remove-entry'])
  })

  it('fehlt der Ordner eines fremd gesperrten Eintrags: kein „Eintrag entfernen …“, wie in der Rückfrage', () => {
    const state = worktree({ missing: true, removable: false })
    expect(ids(menuEntries(worktreeMenuCommands, de, state, 'win32'))).not.toContain('worktree-remove-entry')
  })

  it('was spätere Tickets bringen, steht da und ist gesperrt, bis es sie gibt', () => {
    expect(enabled(worktree({ offers: none, merged: true, cleanable: true }))).toEqual([
      'worktree-open-folder',
      'worktree-copy-path'
    ])
    expect(enabled(worktree({ offers: none, missing: true }))).toEqual(['worktree-copy-path'])
  })
})
