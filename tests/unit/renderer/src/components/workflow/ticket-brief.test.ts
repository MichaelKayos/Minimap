import { describe, expect, it } from 'vitest'
import {
  briefSections,
  showsLead,
  splitImages
} from '../../../../../../src/renderer/src/components/workflow/ticket-brief'

describe('splitImages', () => {
  it('ohne Bilder nur der Text, getrimmt', () => {
    expect(splitImages('  Text  \n')).toEqual({ text: 'Text', images: [] })
  })

  it('nimmt Bilder aus dem Text und fasst leere Zeilen zusammen', () => {
    const { text, images } = splitImages(
      'Der Knopf ist verrutscht.\n\n![Screenshot 1](assets/04-a-1.png)\n\n\n![Screenshot 2](<assets/04 a-2.png> "Titel")\nDanach.'
    )
    expect(text).toBe('Der Knopf ist verrutscht.\n\nDanach.')
    expect(images).toEqual([
      { alt: 'Screenshot 1', src: 'assets/04-a-1.png' },
      { alt: 'Screenshot 2', src: 'assets/04 a-2.png' }
    ])
  })
})

describe('briefSections', () => {
  const section = (heading: string, body: string) => ({ heading, body })

  it('lässt leere Abschnitte weg und erkennt die Abschnitte eines Bugs', () => {
    const sections = briefSections({
      sections: [section('Was passiert', 'Absturz'), section('Leer', '  '), section('Notizen', 'frei')]
    })
    expect(sections.map(({ heading, key }) => [heading, key])).toEqual([
      ['Was passiert', 'actual'],
      ['Notizen', undefined]
    ])
  })

  it('nummerierte Schritte als Liste, andere Schritte als Text', () => {
    const [steps] = briefSections({ sections: [section('Schritte zum Nachstellen', '1. Datei öffnen\n2. Speichern')] })
    expect(steps!.steps).toEqual(['Datei öffnen', 'Speichern'])
    const [plain] = briefSections({ sections: [section('Schritte zum Nachstellen', 'einfach öffnen')] })
    expect(plain!.steps).toBeUndefined()
    expect(plain!.body).toBe('einfach öffnen')
  })

  it('ein Abschnitt nur mit Bild bleibt, ohne Text', () => {
    const [only] = briefSections({ sections: [section('Was passiert', '![Screenshot 1](assets/x.png)')] })
    expect(only).toMatchObject({ body: '', images: [{ alt: 'Screenshot 1', src: 'assets/x.png' }], steps: undefined })
  })
})

describe('showsLead', () => {
  it('die Beschreibung steht da, außer ein Bug sagt „Was passiert“ schon', () => {
    expect(showsLead({ description: 'Auftrag' }, [])).toBe(true)
    expect(showsLead({ description: '  ' }, [])).toBe(false)
    expect(
      showsLead({ description: 'Absturz' }, briefSections({ sections: [{ heading: 'Was passiert', body: 'Absturz' }] }))
    ).toBe(false)
  })
})
