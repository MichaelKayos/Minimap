import { describe, expect, it, vi } from 'vitest'
import type { AppMenuState } from '@src/shared/app-menu-commands'
import { messagesFor } from '@src/shared/i18n'
import { actionSource, type ActionState } from '@src/renderer/src/search/sources/actions'

const de = messagesFor('de')
const state = (fields: Partial<AppMenuState> = {}): AppMenuState => ({
  host: 'win32',
  inEnvironment: true,
  claudeReady: true,
  recording: false,
  ...fields
})
const signal = new AbortController().signal

function source(fields: Partial<ActionState> = {}) {
  const input = {
    read: (): ActionState => ({ messages: de, state: state(), fileOpen: true, ui: {}, ...fields }),
    run: vi.fn()
  }
  return { input, actions: actionSource(input) }
}
const ids = (hits: readonly { id: string }[]): string[] => hits.map(({ id }) => id)

describe('Quelle „Aktionen“ aus dem Befehlsregister (suche/02, Q3)', () => {
  it('zeigt die freigegebenen Befehle des Menüs mit Titel und Kürzel, ohne die Suche selbst', () => {
    const { actions } = source()
    const hits = actions.search('', signal)
    expect(ids(hits)).toContain('new-session')
    expect(ids(hits)).toContain('go-features')
    expect(ids(hits)).toContain('open-folder')
    for (const hidden of ['file-search', 'language', 'auto-save', 'diagnostics-stop']) {
      expect([hidden, ids(hits).includes(hidden)]).toEqual([hidden, false])
    }
    expect(hits.find(({ id }) => id === 'new-session')).toMatchObject({
      source: 'actions',
      parts: [{ text: 'Neue Session', match: false }],
      keys: 'Ctrl+N',
      icon: 'plus'
    })
    expect(hits.find(({ id }) => id === 'open-folder')?.keys).toBe('Ctrl+Shift+O')
  })

  it('„Tastenkürzel“ hat das Symbol einer Liste, nicht den Pfeil der Vorgabe (hotkeys-anzeigen)', () => {
    const { actions } = source()
    expect(actions.search('', signal).find(({ id }) => id === 'key-overview')?.icon).toBe('list')
  })

  it('gesperrte Befehle stehen nicht da: ohne Claude Code keine neue Session', () => {
    const { actions } = source({ state: state({ claudeReady: false }) })
    const found = ids(actions.search('', signal))
    expect(found).not.toContain('new-session')
    expect(found).toContain('new-terminal')
  })

  it('auf der Startseite nur, was ohne Ordner geht', () => {
    const { actions } = source({
      state: state({ inEnvironment: false }),
      ui: {}
    })
    const found = ids(actions.search('', signal))
    expect(found).toContain('open-folder')
    expect(found).toContain('zoom-in')
    expect(found).not.toContain('go-features')
    expect(found).not.toContain('new-terminal')
  })

  it('„Speichern“ nur mit offener Datei im aktiven Feld, „Startseite“ nicht auf der Startseite', () => {
    expect(ids(source().actions.search('', signal))).toEqual(expect.arrayContaining(['save', 'start-page']))
    expect(ids(source({ fileOpen: false }).actions.search('', signal))).not.toContain('save')
    const start = ids(source({ state: state({ inEnvironment: false }), fileOpen: false }).actions.search('', signal))
    expect(start).not.toContain('start-page')
    expect(start).not.toContain('save')
  })

  it('Befehle einer Erweiterung, die nicht läuft, stehen nicht da (erweiterungen/07)', () => {
    expect(ids(source().actions.search('', signal))).toContain('system-monitor')
    expect(ids(source({ stopped: new Set(['system-monitor']) }).actions.search('', signal))).not.toContain(
      'system-monitor'
    )
  })

  it('Befehle der Oberfläche nur mit Handler, mit ihrem Kürzel', () => {
    const { actions } = source({ ui: { 'workspace-switcher': vi.fn() } })
    const hits = actions.search('workspace', signal)
    expect(hits.filter(({ id }) => id === 'workspace-switcher')).toEqual([
      expect.objectContaining({
        id: 'workspace-switcher',
        keys: 'Ctrl+Shift+L'
      })
    ])
    expect(ids(source().actions.search('workspace', signal))).not.toContain('workspace-switcher')
  })

  it.each([
    ['de', 'Workspace', 'go-workspace'],
    ['de', 'Inbox', 'go-inbox'],
    ['de', 'Workflows', 'go-workflows'],
    ['de', 'Arbeitsstände', 'go-workContexts'],
    ['en', 'Work Contexts', 'go-workContexts'],
    ['de', 'Worktrees', 'go-worktrees'],
    ['de', 'Studio', 'go-studio'],
    ['en', 'Studio', 'go-studio'],
    ['de', 'Whiteboards', 'go-whiteboards'],
    ['en', 'Whiteboards', 'go-whiteboards']
  ] as const)(
    'findet die Ribbon-Bereiche unter „Gehe zu“ unter ihrem Titel (%s: %s, app-rahmen/64)',
    (lang, title, id) => {
      const { actions } = source({ messages: messagesFor(lang) })
      const hit = actions.search(title, signal).find((one) => one.id === id)
      expect(hit).toEqual(expect.objectContaining({ id, keys: undefined }))
      expect(hit!.parts.map(({ text }) => text).join('')).toBe(title)
    }
  )

  it.each(['de', 'en'] as const)('„Worktrees“ findet unter Aktionen genau einen Eintrag (%s, M15, 74)', (lang) => {
    const { actions } = source({ messages: messagesFor(lang) })
    expect(ids(actions.search('Worktrees', signal)).filter((id) => id.startsWith('go-'))).toEqual(['go-worktrees'])
  })

  it.each([
    ['de', 'Einstellungen'],
    ['en', 'Settings']
  ] as const)(
    'findet „Gehe zu → Einstellungen“ unter seinem Titel mit Symbol settings und Strg+, (%s, app-rahmen/75, 84)',
    (lang, title) => {
      const { actions } = source({ messages: messagesFor(lang) })
      const hit = actions.search(title, signal).find((one) => one.id === 'go-settings')
      expect(hit).toEqual(expect.objectContaining({ id: 'go-settings', icon: 'settings', keys: 'Ctrl+,' }))
      expect(hit!.parts.map(({ text }) => text).join('')).toBe(title)
    }
  )

  it('findet unscharf und markiert den Treffer', () => {
    const { actions } = source()
    const hits = actions.search('teil', signal)
    // Am Stück vor verstreut: „Neues Terminal“ passt auch (t…e…i…l), steht aber dahinter.
    expect(ids(hits)).toEqual(['go-splitRight', 'go-splitDown', 'new-terminal'])
    expect(hits[0]!.parts).toEqual([
      { text: 'Rechts ', match: false },
      { text: 'teil', match: true },
      { text: 'en', match: false }
    ])
  })

  it('Enter führt den Befehl aus: Menübefehle über den Hauptprozess, die der Oberfläche über ihren Handler', () => {
    const switcher = vi.fn()
    const { actions, input } = source({
      ui: { 'workspace-switcher': switcher }
    })
    const hits = actions.search('', signal)
    actions.open(
      hits.find(({ id }) => id === 'go-features')!,
      'here'
    )
    actions.open(
      hits.find(({ id }) => id === 'workspace-switcher')!,
      'beside'
    )
    expect(input.run).toHaveBeenCalledExactlyOnceWith('go-features')
    expect(switcher).toHaveBeenCalledOnce()
  })

  it('Schnellaktionen: in einem Ordner die vier häufigsten, auf der Startseite nur „Ordner öffnen …“', () => {
    expect(ids(source().actions.quick())).toEqual(['new-session', 'new-terminal', 'open-folder', 'go-features'])
    expect(ids(source({ state: state({ claudeReady: false }) }).actions.quick())).toEqual([
      'new-terminal',
      'open-folder',
      'go-features'
    ])
    const start = source({ state: state({ inEnvironment: false }) }).actions
    expect(ids(start.quick())).toEqual(['open-folder'])
    // Unter „Aktionen“ steht weiter alles, was auf der Startseite geht.
    expect(ids(start.search('', signal))).toEqual(expect.arrayContaining(['open-folder', 'about']))
    expect(start.search('', signal).length).toBeGreaterThan(1)
  })

  it('liest den Stand bei jeder Suche: eine laufende Aufzeichnung bietet „beenden“ statt „starten“ an', () => {
    let recording = false
    const actions = actionSource({
      read: () => ({ messages: de, state: state({ recording }), fileOpen: false, ui: {} }),
      run: vi.fn()
    })
    expect(ids(actions.search('', signal))).toContain('diagnostics-start')
    recording = true
    const found = ids(actions.search('', signal))
    expect(found).toContain('diagnostics-stop')
    expect(found).not.toContain('diagnostics-start')
  })
})

describe('Befehle und Seiten der Nutzer-Erweiterungen (erweiterungen/10)', () => {
  it('stehen unter „Aktionen“ mit dem Titel aus ihrem Katalog und laufen über ihren eigenen Weg', () => {
    const run = vi.fn()
    const { actions, input } = source({ extensions: [{ id: 'zaehler.zaehlen', title: 'Tickets zählen', run }] })
    const hit = actions.search('zählen', signal).find(({ id }) => id === 'zaehler.zaehlen')
    expect(hit).toMatchObject({ source: 'actions', icon: 'arrow', keys: undefined })
    actions.open(hit!, 'here')
    expect(run).toHaveBeenCalledOnce()
    expect(input.run).not.toHaveBeenCalled()
  })
})
