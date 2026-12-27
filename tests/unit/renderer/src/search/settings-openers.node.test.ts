/**
 * Befehle mit `opens: { settings: true }` (erweiterungen/32, Kriterien 8, 9): je laufender Erweiterung ein Handler,
 * der ihre Zeile in den Einstellungen öffnet; aus fehlt er. Mit einer Probe, ohne die Erweiterungs-Entwicklung.
 */
import { describe, expect, it, vi } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { settingsOpeners } from '@src/renderer/src/search/settings-openers'

const probe = definePlugin({
  id: 'probe',
  contract: {},
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: { seite: {} },
  uiCommands: {
    oeffnen: { title: () => 'Öffnen', opens: { settings: true } },
    seite: { title: () => 'Seite', opens: 'seite' },
    still: { title: () => 'Still' }
  }
})

describe('settingsOpeners (erweiterungen/32)', () => {
  it('nur Befehle mit `opens: { settings: true }`, mit der `id` ihrer Erweiterung', () => {
    const open = vi.fn()
    const handlers = settingsOpeners([probe], new Set(), open)
    expect(Object.keys(handlers)).toEqual(['oeffnen'])
    handlers['oeffnen']?.()
    expect(open).toHaveBeenCalledWith('probe')
  })

  it('läuft die Erweiterung nicht (`stopped`), fehlt der Befehl', () => {
    expect(settingsOpeners([probe], new Set(['oeffnen']), vi.fn())).toEqual({})
  })
})
