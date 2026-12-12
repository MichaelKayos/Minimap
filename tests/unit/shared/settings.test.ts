import { describe, expect, it } from 'vitest'
import { readSettings, settingDefaults } from '@src/shared/settings'

describe('Liste der Einstellungen (app-rahmen/50)', () => {
  it('Vorgaben: alles aus, ohne Wahl, Board, Sprache des Systems, Angebot der Einrichtung an', () => {
    expect(settingDefaults()).toEqual({
      autoSave: false,
      language: 'system',
      sidebarWidth: null,
      rightSidebarWidth: null,
      sidebarCollapsed: false,
      sidebarTabs: {},
      preferredSessionKind: 'terminal',
      sessionsLayout: 'cards',
      backlogCollapsed: {},
      sessionTreeCollapsed: {},
      workflowOpenOnly: false,
      workflowLayout: 'board',
      workflowTicketSession: undefined,
      workflowBugSession: undefined,
      setupHintDismissed: [],
      setupOffered: [],
      setupAutoOffer: true
    })
  })

  it('jede Vorgabe ist ein neues Objekt: Ändern an einer Stelle ändert keine andere', () => {
    const first = settingDefaults()
    first.setupOffered.push('/a')
    expect(settingDefaults().setupOffered).toEqual([])
  })

  it('unbekannte Schlüssel lesen sich nicht mit und zählen nicht als ungültig', () => {
    const { values, invalid } = readSettings({ fremd: 1, autoSave: true })
    expect(values).not.toHaveProperty('fremd')
    expect(values.autoSave).toBe(true)
    expect(invalid).toEqual([])
  })

  it('eine Liste, die keine ist, fällt auf die Vorgabe und zählt als ungültig', () => {
    expect(readSettings({ setupOffered: '/a', sidebarTabs: 'explorer' })).toEqual({
      values: settingDefaults(),
      invalid: ['sidebarTabs', 'setupOffered']
    })
  })
})
