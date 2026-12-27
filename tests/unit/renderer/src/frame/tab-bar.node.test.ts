import { describe, expect, it } from 'vitest'
import {
  opensNewTab,
  tabKey,
  tabKind,
  tabLabel,
  tabTexts,
  tabTitle,
  tabTooltip,
  titleIsKind,
  type TabNames
} from '@src/renderer/src/frame/tab-bar'
import { single } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { messagesFor } from '@src/shared/i18n'
import { paneIdOf } from '@src/shared/pane'
import { sid } from '@tests/fakes/session-id'
import { registeredPage } from '@tests/unit/renderer/src/frame/registered-area'

const de = messagesFor('de')
const en = messagesFor('en')
const names: TabNames = {
  session: (id) => (id === 'a' ? 'Ticket 92 bauen' : undefined),
  shell: (id) => (id === 's1' ? 'zsh' : undefined),
  page: (kind) => (kind === 'inbox' ? 'Inbox' : undefined),
  workspace: (id) => (id === 'w1' ? 'Review' : undefined)
}
const alone = (content: Parameters<typeof single>[1]): View => ({ kind: 'open', layout: single(paneIdOf(1), content) })
const key = (name: string, extra: Partial<KeyboardEvent> = {}) => ({
  key: name,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...extra
})

describe('tabTitle', () => {
  it('nennt einen Workspace-Tab „Workspace“, was er auch zeigt', () => {
    expect(tabTitle({ kind: 'workspace', view: alone({ kind: 'file', path: 'a/b.md' }) }, de, names)).toBe('Workspace')
  })

  it('nennt einen unbenannten Workspace-Tab nach seiner Zahl, einen gespeicherten nach seinem Namen (app-rahmen/93)', () => {
    const view = alone(undefined)
    expect(tabTitle({ kind: 'workspace', view, number: 2 }, de, names)).toBe('Workspace 2')
    expect(tabTitle({ kind: 'workspace', view, number: 3 }, en, names)).toBe('Workspace 3')
    expect(tabTitle({ kind: 'workspace', view, workspaceId: 'w1' }, de, names)).toBe('Review')
    // Fehlt der Name (die Bibliothek lädt noch), bleibt das Wort.
    expect(tabTitle({ kind: 'workspace', view, workspaceId: 'w9' }, de, names)).toBe('Workspace')
    expect(tabLabel({ title: 'Workspace 2', kind: tabKind({ kind: 'workspace', panes: 1 }, de) }, 0, 2, de)).toBe(
      'Workspace 2, Workspace, 1 Feld, Tab 1 von 2'
    )
  })

  it('nennt Seiten mit den Worten des Ribbons und der Listen', () => {
    const title = (view: View) => tabTitle({ kind: 'loose', view }, de, names)
    expect(title({ kind: 'grid' })).toBe('Sessions')
    expect(title({ kind: 'archive' })).toBe('Archiv')
    expect(title({ kind: 'features' })).toBe('Feature Backlog')
    expect(title({ kind: 'settings' })).toBe('Einstellungen')
    expect(title({ kind: 'projectMap' })).toBe('Projektkarte')
    expect(title({ kind: 'board', feature: '.scratch/app-rahmen' })).toBe('app-rahmen')
    expect(title({ kind: registeredPage('inbox') })).toBe('Inbox')
  })

  it('nennt eine Session, ein Terminal oder eine Datei allein nach Titel oder Dateinamen', () => {
    const title = (view: View) => tabTitle({ kind: 'kept', view }, de, names)
    expect(title(alone({ kind: 'session', id: sid('a'), reading: false }))).toBe('Ticket 92 bauen')
    expect(title(alone({ kind: 'shell', shell: 's1' }))).toBe('zsh')
    expect(title(alone({ kind: 'file', path: 'docs/adr/0040-tabs.md' }))).toBe('0040-tabs.md')
  })

  it('fällt ohne bekannten Namen auf das Wort der Art zurück', () => {
    expect(tabTitle({ kind: 'loose', view: alone({ kind: 'session', id: sid('x'), reading: true }) }, de, names)).toBe(
      'Session'
    )
    expect(tabTitle({ kind: 'loose', view: alone(undefined) }, de, names)).toBe('Seite')
  })
})

describe('tabLabel', () => {
  it('nennt Titel, Art und „Tab n von m“', () => {
    expect(tabLabel({ title: 'Archiv', kind: tabKind({ kind: 'loose', panes: 0 }, de) }, 1, 3, de)).toBe(
      'Archiv, loser Tab, Tab 2 von 3'
    )
    expect(tabLabel({ title: 'Archive', kind: tabKind({ kind: 'loose', panes: 0 }, en) }, 1, 3, en)).toBe(
      'Archive, temporary tab, Tab 2 of 3'
    )
  })

  it('sagt „Workspace“ beim Workspace-Tab nur einmal, mit der Zahl der Felder', () => {
    const kind = tabKind({ kind: 'workspace', panes: 3 }, de)
    expect(tabLabel({ title: 'Workspace', kind, titleIsKind: true }, 0, 2, de)).toBe('Workspace, 3 Felder, Tab 1 von 2')
    expect(tabKind({ kind: 'workspace', panes: 1 }, de)).toBe('Workspace, 1 Feld')
  })

  it('nennt „braucht dich“ vor der Stelle, wenn eine Session dich braucht (app-rahmen/97)', () => {
    const kind = tabKind({ kind: 'workspace', panes: 3 }, de)
    expect(tabLabel({ title: 'Review', kind }, 0, 2, de, '2 brauchen dich')).toBe(
      'Review, Workspace, 3 Felder, 2 brauchen dich, Tab 1 von 2'
    )
  })

  it('entscheidet aus dem Tab, nicht aus dem Text, ob der Titel das Wort der Art ist', () => {
    expect(titleIsKind({ kind: 'workspace' }, names)).toBe(true)
    expect(titleIsKind({ kind: 'workspace', workspaceId: 'w9' }, names)).toBe(true)
    expect(titleIsKind({ kind: 'workspace', number: 2 }, names)).toBe(false)
    expect(titleIsKind({ kind: 'workspace', workspaceId: 'w1' }, names)).toBe(false)
    expect(titleIsKind({ kind: 'loose' }, names)).toBe(false)
    // Ein gespeicherter Workspace, der „Workspace, 3 Felder“ heißt, behält Titel und Art.
    const kind = tabKind({ kind: 'workspace', panes: 3 }, de)
    expect(tabLabel({ title: 'Workspace, 3 Felder', kind }, 0, 1, de)).toBe(
      'Workspace, 3 Felder, Workspace, 3 Felder, Tab 1 von 1'
    )
  })
})

describe('tabTexts', () => {
  it('setzt Titel, Namen und Tooltip eines Tabs zusammen', () => {
    const tab = { id: 4, kind: 'workspace' as const, view: alone(undefined), panes: 2, front: true }
    expect(tabTexts(tab, 0, 2, de, names, 'braucht dich')).toEqual({
      title: 'Workspace',
      label: 'Workspace, 2 Felder, braucht dich, Tab 1 von 2',
      tooltip: 'Workspace, braucht dich'
    })
  })
})

describe('tabTooltip', () => {
  it('nennt den Titel und „braucht dich“, ohne Art und Stelle (die stehen nur im Namen für Vorleser)', () => {
    expect(tabTooltip('Review')).toBe('Review')
    expect(tabTooltip('Review', '2 brauchen dich')).toBe('Review, 2 brauchen dich')
  })
})

describe('tabKey', () => {
  it('wandert mit ←/→ im Kreis und mit Pos1/Ende an den Rand', () => {
    expect(tabKey(key('ArrowRight'), 2, 3)).toEqual({ kind: 'focus', index: 0 })
    expect(tabKey(key('ArrowLeft'), 0, 3)).toEqual({ kind: 'focus', index: 2 })
    expect(tabKey(key('Home'), 2, 3)).toEqual({ kind: 'focus', index: 0 })
    expect(tabKey(key('End'), 0, 3)).toEqual({ kind: 'focus', index: 2 })
  })

  it('zeigt mit Enter und Leertaste, schließt mit Entf, öffnet das Menü mit Umschalt+F10 und der Menütaste', () => {
    expect(tabKey(key('Enter'), 0, 1)).toEqual({ kind: 'activate' })
    expect(tabKey(key(' '), 0, 1)).toEqual({ kind: 'activate' })
    expect(tabKey(key('Delete'), 0, 1)).toEqual({ kind: 'close' })
    expect(tabKey(key('F10', { shiftKey: true }), 0, 1)).toEqual({ kind: 'menu' })
    expect(tabKey(key('ContextMenu'), 0, 1)).toEqual({ kind: 'menu' })
  })

  it('lässt Kürzel mit Strg, Cmd, Alt oder Umschalt anderen', () => {
    expect(tabKey(key('ArrowRight', { ctrlKey: true }), 0, 2)).toBeUndefined()
    expect(tabKey(key('PageUp', { metaKey: true, shiftKey: true }), 0, 2)).toBeUndefined()
    expect(tabKey(key('ArrowRight', { shiftKey: true }), 0, 2)).toBeUndefined()
    expect(tabKey(key('F10'), 0, 2)).toBeUndefined()
  })
})

describe('opensNewTab', () => {
  const click = (button: number, mods: { ctrlKey?: boolean; metaKey?: boolean } = {}) => ({
    button,
    ctrlKey: false,
    metaKey: false,
    ...mods
  })

  it('öffnet mit Mittelklick überall einen neuen Tab', () => {
    expect(opensNewTab(click(1), true)).toBe(true)
    expect(opensNewTab(click(1), false)).toBe(true)
  })

  it('nimmt Cmd unter macOS und Strg sonst', () => {
    expect(opensNewTab(click(0, { metaKey: true }), true)).toBe(true)
    expect(opensNewTab(click(0, { ctrlKey: true }), true)).toBe(false)
    expect(opensNewTab(click(0, { ctrlKey: true }), false)).toBe(true)
    expect(opensNewTab(click(0, { metaKey: true }), false)).toBe(false)
    expect(opensNewTab(click(0), false)).toBe(false)
  })
})
