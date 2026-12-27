import { describe, expect, it } from 'vitest'
import { ribbonAreaCommands, ribbonResetCommands, ribbonShowCommands } from '@src/shared/ribbon-menu-commands'
import * as studioMenus from '@src/shared/studio/menu-commands'
import { appMenuCommands, appMenuKeys, menuLettersWithCtrlShift } from '@src/shared/app-menu-commands'
import {
  boardNewMenuCommands,
  folderMenuCommands,
  commandForKey,
  commandKeys,
  execute,
  epicMenuCommands,
  featureMenuCommands,
  menuEntries,
  paneMenuCommands,
  sessionMenuCommands,
  shellMenuCommands,
  treeHeadingCommands,
  uiCommands,
  type Group,
  type Handlers,
  type SessionMenuState,
  type TreeHeadingState
} from '@src/shared/commands'
import { acceleratorOf, ariaKeys, matchesKeys, keyLabel, type KeyPress } from '@src/shared/command-keys'
import { entryMenuCommands } from '@src/shared/entry-menu-commands'
import { messagesFor } from '@src/shared/i18n'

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
  linked: false,
  linkable: false,
  ...fields
})
const ids = <Id extends string>(entries: { id: Id }[]): Id[] => entries.map(({ id }) => id)

describe('Befehls-Register (user-interface/05)', () => {
  it('jede Kennung kommt in allen Gruppen nur einmal vor', () => {
    const groups = [
      appMenuCommands,
      sessionMenuCommands,
      treeHeadingCommands,
      featureMenuCommands,
      epicMenuCommands,
      paneMenuCommands,
      // Das Menü ⋯ eines Worktrees prüft tests/unit/shared/commands.worktrees.test.ts gegen diese Gruppen: Es geht mit
      // der Kern-Erweiterung Worktrees (Probe „Entfernen“, erweiterungen/22).
      shellMenuCommands,
      folderMenuCommands,
      boardNewMenuCommands,
      entryMenuCommands,
      ...[...Object.values(studioMenus), ribbonAreaCommands, ribbonShowCommands, ribbonResetCommands],
      uiCommands
    ]
    const all = groups.flatMap((group) => Object.keys(group))
    expect(new Set(all).size).toBe(all.length)
  })

  it('das Menü einer Session: im Baum alle Einträge, auf der Kachel nur, was sie ausführt', () => {
    expect(ids(menuEntries(sessionMenuCommands, de, session(), 'win32'))).toEqual([
      'session-open',
      'session-new-tab',
      'session-beside',
      'session-rename',
      'session-stop',
      'session-archive'
    ])
    expect(menuEntries(sessionMenuCommands, de, session(), 'win32').map(({ label }) => label)).toEqual([
      'Öffnen',
      'In neuem Tab öffnen',
      'Daneben öffnen',
      'Umbenennen …',
      'Session beenden',
      'Archivieren'
    ])
    expect(
      menuEntries(sessionMenuCommands, en, session(), 'win32')
        .slice(-2)
        .map(({ label }) => label)
    ).toEqual(['End session', 'Archive'])
    expect(ids(menuEntries(sessionMenuCommands, de, session({ place: 'tile' }), 'win32'))).toEqual([
      'session-open',
      'session-new-tab',
      'session-rename',
      'session-stop'
    ])
    // Auf der Kachel fehlt „Beenden …“, wenn es nichts zu beenden gibt; im Baum steht es gesperrt.
    expect(
      ids(menuEntries(sessionMenuCommands, de, session({ place: 'tile', stop: undefined, openable: false }), 'win32'))
    ).toEqual(['session-rename'])
    const tree = menuEntries(sessionMenuCommands, de, session({ stop: undefined, ticket: true }), 'win32')
    expect(ids(tree)).toContain('session-ticket')
    // sessions/55: „Verknüpfen …“ nur mit laufendem Feature, „Verknüpfung ändern …“, wenn sie hängt
    expect(ids(tree)).not.toContain('session-link')
    const offer = menuEntries(sessionMenuCommands, de, session({ linkable: true }), 'win32')
    expect(offer.find(({ id }) => id === 'session-link')?.label).toBe('Verknüpfen …')
    const change = menuEntries(sessionMenuCommands, de, session({ linked: true }), 'win32')
    expect(change.find(({ id }) => id === 'session-link')?.label).toBe('Verknüpfung ändern …')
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
      shell: false,
      renameBlocked: undefined,
      stoppable: true,
      stopping: false,
      popup: true,
      closable: false,
      maximized: false
    }
    const entries = menuEntries(paneMenuCommands, de, pane, 'win32')
    // Beenden steht ganz am Ende, mit Strich davor.
    expect(ids(entries)).toEqual([
      'pane-rename',
      'pane-beside',
      'pane-split-right',
      'pane-split-down',
      'pane-lock',
      'pane-stop'
    ])
    expect(entries.map(({ separated }) => separated)).toEqual([false, true, false, false, true, true])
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
      'pane-move',
      'pane-balance',
      'pane-close',
      'pane-lock'
    ])
    expect(
      menuEntries(paneMenuCommands, de, { ...empty, maximized: true }, 'win32').find(({ id }) => id === 'pane-maximize')
    ).toMatchObject({ label: de.environment.pane.restore, keys: 'Control+Shift+M' })
    // Außerhalb der Anordnung nur, was die Session kann.
    expect(ids(menuEntries(paneMenuCommands, de, { ...pane, inPane: false, closable: true }, 'win32'))).toEqual([
      'pane-rename',
      'pane-stop'
    ])
    const shell = { ...pane, session: false, stoppable: false, shell: true }
    const shellEntries = menuEntries(paneMenuCommands, en, shell, 'win32')
    expect(ids(shellEntries)).toEqual([
      'pane-rename',
      'pane-beside',
      'pane-split-right',
      'pane-split-down',
      'pane-close',
      'pane-lock',
      'pane-close-shell'
    ])
    expect(shellEntries.at(-1)).toMatchObject({ label: 'Close terminal', separated: true, danger: true })
    const locked = menuEntries(paneMenuCommands, en, { ...shell, locked: true }, 'win32')
    expect(locked.find(({ id }) => id === 'pane-lock')).toMatchObject({ label: 'Unlock pane', enabled: true })
    expect(locked.find(({ id }) => id === 'pane-close')).toMatchObject({ enabled: false })
  })

  it('ein gesperrtes Feld lässt sich nicht verschieben: „Verschieben“ steht da, ist aber aus', () => {
    const shown = { inPane: true, session: false, shell: false, popup: false, closable: true, maximized: false }
    const pane = { ...shown, renameBlocked: undefined, stoppable: false, stopping: false }
    const paneMenu = (locked: boolean) => menuEntries(paneMenuCommands, de, { ...pane, locked }, 'win32')
    expect(paneMenu(false).find(({ id }) => id === 'pane-move')).toMatchObject({ enabled: true })
    expect(paneMenu(true).find(({ id }) => id === 'pane-move')).toMatchObject({ enabled: false })
    // „In Tab verschieben …“ (app-rahmen/100): nur mit Inhalt, auch allein im Tab; gesperrt steht es aus.
    const tabMove = (state: { locked: boolean; movableToTab?: boolean; closable?: boolean }) =>
      menuEntries(paneMenuCommands, de, { ...pane, ...state }, 'win32').find(({ id }) => id === 'pane-move-tab')
    expect(tabMove({ locked: false })).toBeUndefined()
    expect(tabMove({ locked: false, movableToTab: true, closable: false })).toMatchObject({
      label: 'In Tab verschieben …',
      enabled: true
    })
    expect(tabMove({ locked: true, movableToTab: true })).toMatchObject({ enabled: false })
    // Teilen bleibt: Neben, über und unter einem gesperrten Feld entsteht weiter ein neues.
    const splits = paneMenu(true).filter(({ id }) => id.startsWith('pane-split-'))
    expect(splits.map(({ enabled }) => enabled)).toEqual([true, true])
    const offer = { canInsert: false, canOpenBeside: true, newSession: false, newSessionFiles: 1, canOpenDefault: true }
    const file = { ...offer, inPane: true, paneLayout: 'free' as const, host: 'win32' as const }
    const entry = (paneLocked: boolean) =>
      menuEntries(entryMenuCommands, de, { ...file, paneLocked }, 'win32').find(({ id }) => id === 'entry-move-pane')
    expect(entry(false)).toMatchObject({ enabled: true })
    expect(entry(true)).toMatchObject({ enabled: false })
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
    const [, , rename] = menuEntries(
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
      'tree-new-session',
      'tree-toggle'
    ])
    expect(
      menuEntries(treeHeadingCommands, en, heading({ kind: 'feature', startBlocked: 'Blocked' }), 'win32')[0]
    ).toMatchObject({ label: 'Start new session here', enabled: false, reason: 'Blocked' })
    expect(
      menuEntries(treeHeadingCommands, en, heading({ kind: 'terminals', expanded: undefined }), 'win32')
    ).toMatchObject([{ id: 'tree-new-terminal', label: 'New terminal', enabled: true }])
  })

  it('das Menü einer Shell im Baum bietet neuen Tab, Umbenennen und Schließen, bei beendeter Shell auch Neu öffnen', () => {
    expect(menuEntries(shellMenuCommands, de, { ended: false }, 'win32')).toMatchObject([
      { id: 'shell-new-tab', label: 'In neuem Tab öffnen', enabled: true },
      { id: 'shell-rename', label: 'Terminal umbenennen', enabled: true },
      { id: 'shell-close', label: 'Terminal schließen', enabled: true }
    ])
    expect(menuEntries(shellMenuCommands, en, { ended: true }, 'win32').map(({ label }) => label)).toEqual([
      'Reopen',
      'Open in new tab',
      'Rename terminal',
      'Close terminal'
    ])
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
    const epic = { configured: true, startBlocked: undefined }
    expect(ids(menuEntries(epicMenuCommands, en, { ...epic, listed: false }, 'win32'))).toEqual([
      'epic-open',
      'epic-start-session',
      'epic-register'
    ])
    expect(ids(menuEntries(epicMenuCommands, en, { ...epic, listed: true }, 'win32'))).toEqual([
      'epic-open',
      'epic-start-session',
      'epic-new-feature',
      'epic-assign',
      'epic-edit',
      'epic-delete'
    ])
    // Fehlt Claude Code, steht der Eintrag da, aber gesperrt (workflow-board/57).
    const blocked = menuEntries(epicMenuCommands, en, { ...epic, startBlocked: 'fehlt', listed: true }, 'win32')
    expect(blocked.find(({ id }) => id === 'epic-start-session')?.enabled).toBe(false)
  })

  it('Kürzel je System, für Tooltip und `aria-keyshortcuts`', () => {
    expect(keyLabel(appMenuKeys('win32', 'go-backToGrid'))).toBe('Ctrl+Shift+R')
    expect(keyLabel(appMenuKeys('darwin', 'go-backToGrid'))).toBe('Cmd+Shift+R')
    expect(ariaKeys(appMenuKeys('darwin', 'go-explorer'))).toBe('Meta+Shift+E')
    expect(ariaKeys(commandKeys('darwin', 'sessions-search'))).toBe('Meta+F')
    expect(ariaKeys(commandKeys('linux', 'sessions-search'))).toBe('Control+F')
    expect(keyLabel(commandKeys('win32', 'history-back'))).toBe('Alt+←')
    expect(ariaKeys(commandKeys('win32', 'history-forward'))).toBe('Alt+ArrowRight')
    expect(keyLabel(commandKeys('darwin', 'history-back'))).toBe('Cmd+[')
    expect(commandKeys('win32', 'board-new-ticket')).toBe('N')
  })

  it('schreibt `Mod` als Cmd unter macOS und Strg sonst; Strg+O bleibt unter Windows bei claude', () => {
    expect(appMenuKeys('darwin', 'new-session')).toBe('Command+N')
    expect(appMenuKeys('win32', 'new-session')).toBe('Control+N')
    expect(appMenuKeys('win32', 'open-folder')).toBe('Control+Shift+O')
    expect(appMenuKeys('darwin', 'open-folder')).toBe('Command+O')
    expect(appMenuKeys('darwin', 'save')).toBe('Command+S')
    expect(appMenuKeys('linux', 'go-paneLeft')).toBe('Control+Alt+Left')
    expect(appMenuKeys('darwin', 'go-paneDown')).toBe('Command+Alt+Down')
    expect(appMenuKeys('win32', 'project-setup')).toBe('')
    expect(acceleratorOf({ darwin: 'Command+[', other: 'Alt+Left' }, 'linux')).toBe('Alt+Left')
  })

  it('„Neues Terminal“ ist überall Strg+Umschalt+T, auch unter macOS', () => {
    expect(appMenuKeys('win32', 'new-terminal')).toBe('Control+Shift+T')
    expect(appMenuKeys('linux', 'new-terminal')).toBe('Control+Shift+T')
    expect(appMenuKeys('darwin', 'new-terminal')).toBe('Control+Shift+T')
    expect(keyLabel(appMenuKeys('darwin', 'new-terminal'))).toBe('Ctrl+Shift+T')
  })

  it('nennt dem Terminal unter Windows nur die Strg+Umschalt-Buchstaben', () => {
    expect([...menuLettersWithCtrlShift('win32')].sort().join('')).toBe('adefgjmnorstuw')
    expect([...menuLettersWithCtrlShift('darwin')]).toEqual(['t'])
  })

  it('„Gehe zu“ nimmt die Tasten des ⋯-Menüs: eine Taste, zwei Orte', () => {
    expect(appMenuCommands['go-splitRight'].keys).toBe(paneMenuCommands['pane-split-right'].keys)
    expect(appMenuCommands['go-maximize'].keys).toBe(paneMenuCommands['pane-maximize'].keys)
  })
})

describe('Tasten aus dem Register (app-rahmen/49)', () => {
  const press = (fields: Partial<KeyPress>): KeyPress => ({
    key: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...fields
  })

  it('verlangt die Zusatztasten genau', () => {
    expect(matchesKeys(press({ key: 'f', ctrlKey: true }), 'Mod+F', 'win32')).toBe(true)
    expect(matchesKeys(press({ key: 'F', ctrlKey: true }), 'Mod+F', 'linux')).toBe(true)
    expect(matchesKeys(press({ key: 'f', metaKey: true }), 'Mod+F', 'darwin')).toBe(true)
    expect(matchesKeys(press({ key: 'f', ctrlKey: true }), 'Mod+F', 'darwin')).toBe(false)
    expect(matchesKeys(press({ key: 'f', ctrlKey: true, shiftKey: true }), 'Mod+F', 'win32')).toBe(false)
    expect(matchesKeys(press({ key: 'f', ctrlKey: true, altKey: true }), 'Mod+F', 'win32')).toBe(false)
    expect(matchesKeys(press({ key: 'F', ctrlKey: true, shiftKey: true }), 'Mod+Shift+F', 'win32')).toBe(true)
    expect(matchesKeys(press({ key: 'ArrowLeft', altKey: true }), 'Alt+Left', 'win32')).toBe(true)
    expect(matchesKeys(press({ key: '+', ctrlKey: true }), 'Mod+Plus', 'win32')).toBe(true)
  })

  it('ein Zeichen ohne Zusatztaste gilt auch mit Umschalt; AltGr und Eingabe-Editor nie', () => {
    expect(matchesKeys(press({ key: '/', shiftKey: true }), '/', 'win32')).toBe(true)
    expect(matchesKeys(press({ key: 'N', shiftKey: true }), 'N', 'win32')).toBe(true)
    expect(matchesKeys(press({ key: 'n', isComposing: true }), 'N', 'win32')).toBe(false)
    const altGraph = { getModifierState: (name: string) => name === 'AltGraph' }
    expect(matchesKeys(press({ key: 'ArrowLeft', altKey: true, ...altGraph }), 'Alt+Left', 'linux')).toBe(false)
  })

  /** Die Gruppen, deren Tasten ein Handler bekommt, und das Ereignis, das ihre Taste auf einem System schickt. */
  const groups: Group<string, never>[] = [
    appMenuCommands,
    sessionMenuCommands,
    treeHeadingCommands,
    featureMenuCommands,
    epicMenuCommands,
    paneMenuCommands,
    entryMenuCommands,
    uiCommands
  ]
  const hosts = ['darwin', 'win32', 'linux'] as const
  const KEYS: Record<string, string> = {
    Left: 'ArrowLeft',
    Right: 'ArrowRight',
    Up: 'ArrowUp',
    Down: 'ArrowDown',
    Esc: 'Escape'
  }
  const KEYS_PLUS: Record<string, string> = { ...KEYS, Plus: '+' }
  function pressOf(accelerator: string): KeyPress {
    const parts = accelerator.split('+')
    const key = parts.pop()!
    return press({
      key: KEYS_PLUS[key] ?? (key.length === 1 ? key.toLowerCase() : key),
      ctrlKey: parts.includes('Control'),
      metaKey: parts.includes('Command'),
      altKey: parts.includes('Alt'),
      shiftKey: parts.includes('Shift')
    })
  }
  /** Je System und Bereich alle Befehle mit Taste. */
  const scoped = hosts.flatMap((host) =>
    groups.flatMap((group) =>
      Object.entries(group)
        .filter(([, command]) => command.keys !== undefined && command.scope !== undefined)
        .map(([id, command]) => ({ host, id, scope: command.scope!, keys: acceleratorOf(command.keys!, host), group }))
    )
  )

  it('jede Taste aus dem Register trifft ihren Befehl in seinem Bereich, auf jedem System', () => {
    expect(scoped.length).toBeGreaterThan(30)
    for (const { host, id, scope, keys, group } of scoped) {
      const neighbours = scoped.filter((other) => other.host === host && other.scope === scope && other.group === group)
      expect([
        host,
        keys,
        commandForKey(
          pressOf(keys),
          group,
          neighbours.map(({ id }) => id),
          host
        )
      ]).toEqual([host, keys, id])
    }
  })

  it('keine zwei Befehle im selben Bereich teilen eine Taste', () => {
    const seen = new Map<string, string>()
    for (const { host, id, scope, keys } of scoped) {
      const slot = `${host} ${scope} ${keys}`
      expect([slot, seen.get(slot)]).toEqual([slot, undefined])
      seen.set(slot, id)
    }
  })

  it('kein Kürzel der Oberfläche nimmt eine Taste des App-Menüs: Die hat Electron vorher', () => {
    for (const host of hosts) {
      const app = new Set(scoped.filter((one) => one.host === host && one.scope === 'app').map(({ keys }) => keys))
      const taken = scoped.filter((one) => one.host === host && one.scope !== 'app' && app.has(one.keys))
      expect(taken).toEqual([])
    }
  })

  it('die Suche ist Mod+K im ganzen Fenster und ist die einzige Taste Mod+K in jedem Bereich (suche/02, Q13)', () => {
    for (const host of hosts) {
      const keys = acceleratorOf('Mod+K', host)
      expect(scoped.filter((one) => one.host === host && one.keys === keys).map(({ id }) => id)).toEqual(['app-search'])
      expect(commandForKey(pressOf(keys), uiCommands, ['app-search', 'sessions-search'], host)).toBe('app-search')
    }
  })

  it('führt einen Befehl aus der Tabelle aus; `false` und ein fehlender Handler nehmen nichts', () => {
    const handlers: Handlers<'a' | 'b' | 'c', number> = { a: (n) => void n, b: () => false }
    expect(execute(handlers, 'a', 1)).toBe(true)
    expect(execute(handlers, 'b', 1)).toBe(false)
    expect(execute(handlers, 'c', 1)).toBe(false)
  })
})
