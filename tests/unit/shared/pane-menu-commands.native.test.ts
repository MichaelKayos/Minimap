import { describe, expect, it } from 'vitest'
import { menuEntries } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'
import { paneMenuCommands, type NativePaneMenu, type PaneMenuState } from '@src/shared/pane-menu-commands'

const de = messagesFor('de')
const ids = (entries: { id: string }[]): string[] => entries.map(({ id }) => id)

const free: NativePaneMenu = {
  actions: true,
  desk: false,
  plan: false,
  viewOnly: false,
  ended: false,
  archived: false,
  known: true,
  free: true
}
function state(native: Partial<NativePaneMenu> = {}, fields: Partial<PaneMenuState> = {}): PaneMenuState {
  return {
    inPane: true,
    session: true,
    shell: false,
    renameBlocked: undefined,
    stoppable: false,
    stopping: false,
    popup: true,
    closable: false,
    maximized: false,
    native: { ...free, ...native },
    ...fields
  }
}

describe('das ⋯-Menü einer Agenten-Session (native-agent-sessions/80)', () => {
  it('Umbenennen, die Aktionen der Session, die Einträge des Feldes und Beenden am Ende', () => {
    const entries = menuEntries(paneMenuCommands, de, state(), 'win32')
    expect(ids(entries)).toEqual([
      'pane-rename',
      'pane-native-preview',
      'pane-native-handoff',
      'pane-native-excerpts',
      'pane-native-team',
      'pane-native-automation',
      'pane-beside',
      'pane-split-right',
      'pane-split-down',
      'pane-lock',
      'pane-native-close'
    ])
    expect(entries.map(({ separated }) => separated)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      true,
      true
    ])
    expect(entries.slice(1, 6).map(({ label }) => label)).toEqual([
      de.nativeActions.preview,
      de.nativeActions.handoff,
      de.nativeActions.excerpts,
      de.nativeActions.team,
      de.nativeActions.automation
    ])
    expect(entries.at(-1)).toMatchObject({ label: de.nativeChat.nativeManagement.close, enabled: true, danger: true })
  })

  it('mit Begleitfläche auch Änderungen und Terminal, mit Plan auch den Plan', () => {
    const desk = ids(menuEntries(paneMenuCommands, de, state({ desk: true }), 'win32'))
    expect(desk.filter((id) => id.startsWith('pane-native-'))).toEqual([
      'pane-native-preview',
      'pane-native-handoff',
      'pane-native-excerpts',
      'pane-native-team',
      'pane-native-automation',
      'pane-native-changes',
      'pane-native-terminal',
      'pane-native-close'
    ])
    const plan = menuEntries(paneMenuCommands, de, state({ desk: true, plan: true }), 'win32')
    expect(plan.find(({ id }) => id === 'pane-native-plan')?.label).toBe(de.nativeDesk.plan)
    // Der Plan braucht die Begleitfläche.
    expect(ids(menuEntries(paneMenuCommands, de, state({ plan: true }), 'win32'))).not.toContain('pane-native-plan')
  })

  it('ohne Stand keine Aktionen; nur ansehen sperrt sie', () => {
    expect(ids(menuEntries(paneMenuCommands, de, state({ actions: false }), 'win32'))).not.toContain(
      'pane-native-preview'
    )
    const viewOnly = menuEntries(paneMenuCommands, de, state({ viewOnly: true }), 'win32')
    expect(viewOnly.find(({ id }) => id === 'pane-native-team')).toMatchObject({ enabled: false })
  })

  it('Beenden ist gesperrt, solange die Session nicht frei ist, und nennt den Grund', () => {
    const busy = menuEntries(paneMenuCommands, de, state({ free: false }), 'win32')
    expect(busy.at(-1)).toMatchObject({
      id: 'pane-native-close',
      enabled: false,
      reason: de.nativeChat.nativeManagement.interruptFirst
    })
  })

  it('eine beendete Session bietet „Verlauf lokal löschen“ statt Beenden', () => {
    const ended = menuEntries(paneMenuCommands, de, state({ ended: true, free: false }), 'win32')
    expect(ids(ended)).not.toContain('pane-native-close')
    expect(ended.at(-1)).toMatchObject({
      id: 'pane-native-delete-history',
      label: de.nativeChat.nativeManagement.deleteHistory,
      enabled: true,
      danger: true
    })
  })

  it('ohne bekannten Stand steht Beenden nicht im Menü', () => {
    const loading = menuEntries(paneMenuCommands, de, state({ known: false, free: false }), 'win32')
    expect(ids(loading)).not.toContain('pane-native-close')
  })

  it('eine beendete Session lässt sich archivieren, eine archivierte wiederherstellen (native-agent-sessions/81)', () => {
    const ended = menuEntries(paneMenuCommands, de, state({ ended: true, free: false }), 'win32')
    expect(ids(ended).slice(-2)).toEqual(['pane-native-archive', 'pane-native-delete-history'])
    expect(ended.at(-2)).toMatchObject({ label: de.sidebar.menu.archive, enabled: true, separated: true })
    expect(ended.at(-2)).not.toHaveProperty('danger', true)
    const archived = menuEntries(paneMenuCommands, de, state({ ended: true, archived: true, free: false }), 'win32')
    expect(ids(archived).slice(-2)).toEqual(['pane-native-unarchive', 'pane-native-delete-history'])
    expect(archived.at(-2)).toMatchObject({ label: de.sidebar.menu.unarchive })
    expect(ids(menuEntries(paneMenuCommands, de, state({}), 'win32'))).not.toContain('pane-native-archive')
  })

  it('außerhalb der Anordnung nur, was die Session kann', () => {
    expect(ids(menuEntries(paneMenuCommands, de, state({}, { inPane: false }), 'win32'))).toEqual([
      'pane-rename',
      'pane-native-preview',
      'pane-native-handoff',
      'pane-native-excerpts',
      'pane-native-team',
      'pane-native-automation',
      'pane-native-close'
    ])
  })

  it('ohne Agenten-Session keine ihrer Einträge', () => {
    const terminal = menuEntries(paneMenuCommands, de, state({}, { native: undefined, stoppable: true }), 'win32')
    expect(ids(terminal).some((id) => id.startsWith('pane-native-'))).toBe(false)
  })
})
