import { describe, expect, it } from 'vitest'
import { readDesignText, renameDesignText } from '@src/main/studio/design-system-text'

const design = [
  '---',
  '# Marke des Kundenportals',
  'name: Kundenportal # wie im Handbuch',
  'colors:',
  '  brand: "#0b5fff"   # Hauptfarbe',
  'extra: [a, b]',
  '---',
  '',
  '# Leitlinien',
  '',
  'Ruhig und klar.',
  ''
].join('\n')

describe('Name im Frontmatter umschreiben (design-systems/06, D8, D29)', () => {
  it('ändert nur den Wert von name; Kommentare, andere Schlüssel und Text bleiben Zeichen für Zeichen', () => {
    const renamed = renameDesignText(design, 'Kundenportal (Kopie)')
    expect(renamed).toEqual({ text: design.replace('name: Kundenportal #', 'name: Kundenportal (Kopie) #') })
  })

  it('setzt einen Namen mit Sonderzeichen in Anführungszeichen, lesbar als derselbe Name', () => {
    const renamed = renameDesignText(design, 'Marke: "neu" #1')
    if ('reason' in renamed) throw new Error(renamed.reason)
    const read = readDesignText(renamed.text)
    expect('reason' in read ? undefined : read.tokens.name).toBe('Marke: "neu" #1')
    expect(renamed.text).toContain('# Marke des Kundenportals')
    expect(renamed.text).toContain('  brand: "#0b5fff"   # Hauptfarbe')
  })

  it('ergänzt einen fehlenden Namen über das Dokument und lässt Kommentare stehen, auch mit CRLF', () => {
    const crlf = '---\r\n# Tokens\r\ncolors:\r\n  brand: "#fff" # hell\r\n---\r\nText\r\n'
    const renamed = renameDesignText(crlf, 'Neu')
    if ('reason' in renamed) throw new Error(renamed.reason)
    expect(renamed.text).toBe('---\r\n# Tokens\r\ncolors:\r\n  brand: "#fff" # hell\r\nname: Neu\r\n---\r\nText\r\n')
  })

  it('ersetzt einen Namen, der kein einfacher Wert ist', () => {
    const renamed = renameDesignText('---\nname:\n  de: Marke\ncolors:\n  a: "#000"\n---\n', 'Marke')
    if ('reason' in renamed) throw new Error(renamed.reason)
    expect(readDesignText(renamed.text)).toMatchObject({ tokens: { name: 'Marke', colors: { a: '#000' } } })
  })

  it('lehnt ohne lesbares Frontmatter oder mit Konfliktmarken ab', () => {
    expect(renameDesignText('# Nur Text\n', 'X')).toEqual({ reason: 'invalid-format' })
    expect(renameDesignText('---\n---\nText\n', 'X')).toEqual({ reason: 'invalid-format' })
    expect(renameDesignText('---\nname: [offen\n---\n', 'X')).toEqual({ reason: 'invalid-format' })
    expect(renameDesignText('---\n- a\n---\n', 'X')).toEqual({ reason: 'invalid-format' })
    expect(renameDesignText('<<<<<<< HEAD\n---\nname: A\n---\n=======\n>>>>>>> b\n', 'X')).toEqual({
      reason: 'conflicted'
    })
  })
})
