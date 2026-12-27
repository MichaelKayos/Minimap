import { describe, expect, it } from 'vitest'
import {
  designSystemRequest,
  designSystemStartName,
  specimenRequest
} from '@src/renderer/src/studio/design-system-start'
import { designSystems as de } from '@src/shared/i18n/de/studio-design-systems'
import { designSystems as en } from '@src/shared/i18n/en/studio-design-systems'

const id = 'ds-01m9kz00000000000a'
const folder = `.minimap/studio/design-systems/${id}`

describe('Startauftrag eines neuen Designsystems (design-systems/06, D21)', () => {
  it('nennt DESIGN.md und preview.html im Ordner und die Regeln', () => {
    const text = designSystemRequest({ id, from: 'derive' }, 'Projektstil', '', de.start)
    expect(text).toContain(`„Projektstil“`)
    expect(text).toContain(`${folder}/DESIGN.md im DESIGN.md-Format`)
    expect(text).toContain(`${folder}/preview.html: Farben, Schriftskala, Abstände und jede Komponente aus components`)
    expect(text).toContain('nur mit --ds-*-Variablen')
    expect(text.endsWith(de.start.deriveExtra)).toBe(true)
  })

  it('hängt bei „Aus Beschreibung“ die Beschreibung an; ohne Namen steht „…“', () => {
    const text = designSystemRequest({ id, from: 'describe' }, '  ', ' Dunkel, ruhig. ', de.start)
    expect(text).toContain('„…“')
    expect(text.endsWith(`${de.start.describeExtra}\n\nDunkel, ruhig.`)).toBe(true)
    expect(designSystemRequest({ id, from: 'describe' }, 'A', '', de.start).endsWith(de.start.describeExtra)).toBe(true)
  })

  it('folgt der Sprache der Oberfläche', () => {
    expect(designSystemRequest({ id, from: 'derive' }, 'Style', '', en.start)).toContain(
      `Create the design system “Style”: ${folder}/DESIGN.md`
    )
    expect(designSystemStartName({ id, from: 'derive' }, en.start)).toBe('Project style')
    expect(designSystemStartName({ id, from: 'describe' }, de.start)).toBe('Neues Designsystem')
  })
})

describe('Startauftrag an „Musterseite fehlt“ (design-systems/07, D21, D29)', () => {
  const system = { id, folder, name: 'Kundenportal', hasPreview: false }

  it('mit DESIGN.md: baut die Musterseite daraus, mit Pfaden und Regeln', () => {
    const text = specimenRequest(system, de.start)
    expect(text).toContain('„Kundenportal“')
    expect(text).toContain(`${folder}/preview.html`)
    expect(text).toContain(`aus ${folder}/DESIGN.md`)
    expect(text).toContain('jede Komponente aus components mit ihren Zuständen')
    expect(text).toContain('nur mit --ds-*-Variablen')
    expect(text).not.toContain('zuerst')
  })

  it('ohne DESIGN.md: schreibt sie zuerst, dann die Musterseite', () => {
    const text = specimenRequest({ ...system, invalid: 'missing-design' }, de.start)
    expect(text).toContain(`zuerst ${folder}/DESIGN.md im DESIGN.md-Format`)
    expect(text).toContain(`${folder}/preview.html`)
    expect(text).toContain('nur mit --ds-*-Variablen')
  })

  it('nennt die verknüpfte DESIGN.md am Ort; ohne Namen die ID; Englisch', () => {
    const text = specimenRequest({ ...system, name: undefined, linkedFile: 'docs/DESIGN.md' }, en.start)
    expect(text).toContain(`“${id}”`)
    expect(text).toContain('from docs/DESIGN.md')
    expect(text).toContain(`${folder}/preview.html`)
    expect(text).toContain('using only --ds-* variables')
  })
})
