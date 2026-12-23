/**
 * Kürzel laufender Nutzer-Erweiterungen in der Übersicht (erweiterungen/28): eine Zeile an `before` in ihrem
 * Bereich, sonst am Ende, mit der Sprache ihres Titels; ohne `added` bleibt die Übersicht, wie sie war.
 */
import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { buildKeyOverview, type AddedKey } from '@src/shared/key-overview'

const m = messagesFor('de')
const context = { host: 'linux' as const, window: 'environment' as const, m }
const general = (added?: readonly AddedKey[]) =>
  buildKeyOverview({ ...context, ...(added && { added }) }).find(({ id }) => id === 'general')!.rows

describe('Übersicht der Tastenkürzel: Nutzer-Erweiterungen (erweiterungen/28)', () => {
  it('ohne added unverändert', () => {
    expect(buildKeyOverview({ ...context, added: [] })).toEqual(buildKeyOverview(context))
  })

  it('an before in seinem Bereich, mit lang und beschrifteter Taste', () => {
    const before = general()
    const at = before.findIndex(({ ids }) => ids.includes('key-overview'))
    const rows = general([
      { id: 'zaehler.zaehlen', area: 'general', before: 'key-overview', title: 'Count', lang: 'en', keys: 'Mod+Alt+K' }
    ])
    expect(rows[at]).toMatchObject({ ids: ['zaehler.zaehlen'], action: 'Count', lang: 'en', keys: ['Ctrl+Alt+K'] })
    expect(rows[at + 1]?.ids).toContain('key-overview')
  })

  it('ohne before oder mit unbekanntem am Ende des Bereichs', () => {
    const rows = general([
      { id: 'zaehler.a', area: 'general', title: 'A', lang: 'de', keys: 'Mod+Alt+K' },
      { id: 'zaehler.b', area: 'general', before: 'fehlt', title: 'B', lang: 'de', keys: 'Mod+Alt+L' }
    ])
    expect(rows.slice(-2).map(({ ids }) => ids)).toEqual([['zaehler.a'], ['zaehler.b']])
  })
})
