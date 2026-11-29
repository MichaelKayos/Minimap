import { describe, expect, it } from 'vitest'
import { droppedMention, isFileDrag, startFileDrag } from './file-drag'

/** So viel von `DataTransfer`, wie ein Zug aus dem Baum braucht. */
function transfer(initial: Record<string, string> = {}): DataTransfer {
  const data = new Map(Object.entries(initial))
  return {
    get types() {
      return [...data.keys()]
    },
    getData: (type: string) => data.get(type) ?? '',
    setData: (type: string, value: string) => void data.set(type, value)
  } as unknown as DataTransfer
}

const asObject = (data: DataTransfer): Record<string, string> =>
  Object.fromEntries(data.types.map((type) => [type, data.getData(type)]))

describe('Datei aus dem Baum ziehen', () => {
  it('gibt beim Loslassen die Erwähnung der gezogenen Datei zurück', () => {
    const data = transfer()
    startFileDrag(data, '@docs/Konzept.md')
    expect(isFileDrag(data)).toBe(true)
    expect(droppedMention(data)).toBe('@docs/Konzept.md')
  })

  // Andere Programme dürfen beim Loslassen darauf nichts einfügen, etwa in ein
  // Textfeld.
  it('legt den Pfad nicht in den gezogenen Daten ab', () => {
    const data = transfer()
    startFileDrag(data, '@geheim.txt')
    expect(data.types).not.toContain('text/plain')
    expect(JSON.stringify(asObject(data))).not.toContain('geheim')
  })

  it('erkennt Fremdes nicht als Zug aus dem Baum', () => {
    for (const data of [
      transfer({ 'text/plain': 'rm -rf x\n' }),
      transfer({ Files: '' }),
      transfer({ 'text/uri-list': 'file:///etc/passwd' })
    ]) {
      expect(isFileDrag(data)).toBe(false)
      expect(droppedMention(data)).toBeUndefined()
    }
    expect(isFileDrag(null)).toBe(false)
    expect(droppedMention(null)).toBeUndefined()
  })

  // Eine Webseite oder ein anderes Fenster der App kann denselben Typ benutzen.
  it('glaubt nicht allein dem Typ der Daten', () => {
    const own = transfer()
    startFileDrag(own, '@README.md')
    const [type] = own.types
    for (const value of ['', 'README.md', '@README.md', 'ende\r']) {
      expect(droppedMention(transfer({ [type!]: value }))).toBeUndefined()
    }
  })

  // Scrollt die gezogene Zeile aus dem Baum, meldet der Browser kein Ende.
  it('kennt nur den neuesten Zug', () => {
    const first = transfer()
    const second = transfer()
    startFileDrag(first, '@eins.txt')
    startFileDrag(second, '@zwei.txt')
    expect(droppedMention(first)).toBeUndefined()
    expect(droppedMention(second)).toBe('@zwei.txt')
  })
})
