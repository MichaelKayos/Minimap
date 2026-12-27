// Ticket 16: Ein Abschnitt der App in einem Projektdokument steht zwischen eigenen Markierungen. Erneutes Übernehmen
// ersetzt ihn, statt ihn ein zweites Mal anzuhängen; fremder Text bleibt, wie er ist.
import { describe, expect, it } from 'vitest'
import { plainLine, withSection } from '@src/shared/interactions/document-section'

const KEY = 'interaction:i1'

describe('Abschnitt in einem Projektdokument', () => {
  it('legt eine fehlende Datei mit dem Abschnitt an', () => {
    expect(withSection(undefined, KEY, ['## Release', '', '- Pilotteam'])).toBe(
      '<!-- minimap:interaction:i1 -->\n## Release\n\n- Pilotteam\n<!-- /minimap:interaction:i1 -->\n'
    )
  })

  it('hängt den Abschnitt mit einer Leerzeile an den vorhandenen Text', () => {
    const text = '# Spezifikation\n\nZiel.\n\n\n'
    expect(withSection(text, KEY, ['## Release'])).toBe(
      '# Spezifikation\n\nZiel.\n\n<!-- minimap:interaction:i1 -->\n## Release\n<!-- /minimap:interaction:i1 -->\n'
    )
  })

  it('ersetzt den eigenen Abschnitt, statt ihn zu verdoppeln; der Text davor und danach bleibt', () => {
    const first = withSection('# Spezifikation\n', KEY, ['## Release', '- Pilotteam'])
    const edited = `${first}\n## Danach\n`
    const again = withSection(edited, KEY, ['## Release', '- Alle Nutzer'])
    expect(again.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(again).toBe(
      '# Spezifikation\n\n<!-- minimap:interaction:i1 -->\n## Release\n- Alle Nutzer\n<!-- /minimap:interaction:i1 -->\n\n## Danach\n'
    )
    expect(withSection(again, KEY, ['## Release', '- Alle Nutzer'])).toBe(again)
  })

  it('behält Zeilenenden mit CR LF', () => {
    const text = '# Spezifikation\r\n'
    expect(withSection(text, KEY, ['## Release'])).toBe(
      '# Spezifikation\r\n\r\n<!-- minimap:interaction:i1 -->\r\n## Release\r\n<!-- /minimap:interaction:i1 -->\r\n'
    )
  })

  it('lässt einen anderen Abschnitt und eine verwaiste Anfangsmarke stehen', () => {
    const other = withSection('# Spezifikation\n', 'interaction:i2', ['## Andere'])
    const orphan = `<!-- minimap:interaction:i1 -->\nNutzertext\n${other}`
    const next = withSection(orphan, KEY, ['## Release'])
    expect(next).toContain('Nutzertext')
    expect(next).toContain('## Andere')
    expect(withSection(next, KEY, ['## Release'])).toBe(next)
  })

  it('macht fremden Text zu einer Zeile ohne Markierung', () => {
    expect(plainLine('Zwei\nZeilen <!-- minimap:x --> Ende')).toBe('Zwei Zeilen <! -- minimap:x -- > Ende')
  })
})
