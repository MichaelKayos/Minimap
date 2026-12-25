import { describe, expect, it } from 'vitest'
import { readBpmn, writeBpmn } from '@src/shared/workflows/bpmn'
import { parseDocument } from '@src/shared/workflows/bpmn/xml'

const count = <T>(length: number, item: (index: number) => T) => Array.from({ length }, (_, index) => item(index))
const html = '<a xmlns="http://www.w3.org/1999/xhtml">'

/**
 * Formen, an denen der Parser quadratisch hängt. Die Größen kosten ihn je rund 3 bis 10 Sekunden,
 * die Ablehnung wenige Millisekunden. Die Grenze liegt weit über dem einen und unter dem anderen.
 */
describe('Bösartiges XML hält den Leser nicht auf', () => {
  it.each([
    ['<! mit Leerzeichen ohne Ende', 'xml', () => '<a><!' + ' '.repeat(100_000)],
    ['<! mit Leerzeichen und Ende', 'xml', () => '<a><!' + ' '.repeat(100_000) + 'x></a>'],
    ['<! hinter einem Endtag mit Anführungszeichen', 'xml', () => `<a></"b><!${' '.repeat(100_000)}"></a>`],
    ['Verarbeitungsanweisungen ohne Ende', 'xml', () => '<a>' + '<?a '.repeat(13_000)],
    ['Elemente ohne Ende', 'xml', () => '<a>' + '<b'.repeat(15_000)],
    ['Kommentare ohne Ende', 'xml', () => '<a>' + '<!--'.repeat(12_000)],
    ['CDATA ohne Ende', 'xml', () => '<a>' + '<![CDATA['.repeat(20_000)],
    ['Anführungszeichen ohne Ende', 'xml', () => '<a>' + '<b c="'.repeat(16_000)],
    [
      'lauter verschiedene Elementnamen',
      'unsupported',
      () => `<a>${count(28_000, (i) => `<b${i}></b${i}>`).join('')}</a>`
    ],
    ['Namensräume in jeder Ebene', 'unsupported', () => '<a xmlns:b="c">'.repeat(25_000) + '</a>'.repeat(25_000)],
    [
      'ein weit oben erklärtes Präfix in tiefer Ebene',
      'unsupported',
      () => count(4_999, (i) => `<a xmlns:b${i}="c">`).join('') + '<b0:a/>'.repeat(120_000) + '</a>'.repeat(4_999)
    ],
    ['Endtags ohne Anfang zwischen Text', 'xml', () => '<a>' + 'x</c>x<d/>'.repeat(20_000) + '</a>'],
    ['Endtags ohne Anfang vor Kommentaren', 'xml', () => '<a>' + 'x</c>x<!---->'.repeat(20_000) + '</a>'],
    ['leere Endtags zwischen Text', 'xml', () => '<a>' + 'x</>x<d/>'.repeat(20_000) + '</a>'],
    ['Endtags mit führendem Leerzeichen', 'xml', () => '<a>' + 'x</ a>x<d/>'.repeat(20_000) + '</a>'],
    ['Leerraum zwischen / und >', 'xml', () => '<a>' + '<d/ >x</d>x'.repeat(12_000) + '</a>'],
    ['Zeilenumbruch zwischen / und >', 'xml', () => '<a>' + '<d/\n>x</d>x'.repeat(12_000) + '</a>'],
    ['Leerraum zwischen / und > nach Attributen', 'xml', () => '<a>' + '<d b="c"/ >x</d>x'.repeat(12_000) + '</a>'],
    ['Kommentare neben einer Wurzel mit Leerraum in />', 'xml', () => '<a/ >' + '<!---->'.repeat(40_000) + '</a>'],
    ['Steuerzeichen im Elementnamen', 'xml', () => '<a>' + '<d\u0001 xmlns:b="c"></d\u0001>'.repeat(20_000) + '</a>'],
    ['U+0080 im Elementnamen', 'xml', () => '<a>' + '<d\u0080 xmlns:b="c"></d\u0080>'.repeat(20_000) + '</a>'],
    ['Verarbeitungsanweisungen in Form eines Elements', 'xml', () => '<a>' + '<?a/>'.repeat(30_000) + '</a>'],
    ['Verarbeitungsanweisungen in Form eines Tagpaars', 'xml', () => '<a>' + '<?a></?a>'.repeat(20_000) + '</a>'],
    ['CDATA in Form eines Elements', 'xml', () => '<a>' + '<![CDATA[/>'.repeat(70_000) + '</a>'],
    ['Kommentare in Form eines Elements', 'xml', () => '<a>' + '<!--/>'.repeat(50_000) + '</a>'],
    ['ein sehr langer Elementname ohne Ende', 'xml', () => '<' + 'a'.repeat(999_999)],
    ['ein sehr langer Attributname ohne Ende', 'xml', () => '<a ' + 'b'.repeat(999_997)],
    ['Leerraum im Tag ohne Ende', 'xml', () => '<a' + ' '.repeat(999_997) + 'b'],
    ['ein Tag mit vielen Attributen ohne Ende', 'xml', () => '<a' + ' b=""'.repeat(199_999)],
    ['Kommentare neben der Wurzel', 'unsupported', () => '<a/>' + '<!---->'.repeat(30_000)],
    ['HTML-Textfelder', 'unsupported', () => html + '<textarea>&amp;'.repeat(7_000) + '</textarea ></a>']
  ])(
    '%s',
    (_, reason, text) => {
      const xml = text()
      const start = performance.now()
      expect(readBpmn(xml)).toEqual({ reason })
      expect(performance.now() - start).toBeLessThan(2_000)
    },
    60_000
  )
})

describe('Gültiges XML', () => {
  it('ist bis 500 Ebenen lesbar, tiefer sicher kein Workflow', () => {
    const nested = (depth: number) => '<a>'.repeat(depth) + '</a>'.repeat(depth)
    expect(parseDocument(nested(500))?.documentElement.nodeName).toBe('a')
    expect(parseDocument(nested(501))).toBeNull()
    expect(readBpmn(nested(501))).toEqual({ reason: 'unsupported' })
  })

  it.each([
    ['ein Kommentar', '<a><!-- <! <?x <b " \' --></a>'],
    ['CDATA', '<a><![CDATA[ <!   <?x <!-- <b " ]]></a>'],
    ['eine Verarbeitungsanweisung', '<?xml version="1.0"?><?x <! <b " ?><a/>'],
    ['ein Attribut mit spitzer Klammer', `<a b="> ' />" c='> " '><d /></a >`],
    ['Leerraum im Endtag', '<a><b:c>x</b:c \t\r\n>x<d/></a\n>'],
    ['Anführungszeichen im Text', '<a>" <b/> \' </a>'],
    ['Leerraum und Zeilenumbruch im Tag', '<a\r\n\tb = "1"\n c\t=\r\'2\'\n><d /><e\n/></a>'],
    ['Namen mit Umlaut, Punkt, Bindestrich und Präfix', '<a xmlns:ü="u"><ü:größe.x-1 ü:ä.b-c="1"></ü:größe.x-1></a>'],
    ['BOM und XML-Kopf', '\uFEFF<?xml version="1.0" encoding="UTF-8"?>\r\n<a>&amp;&#228;&#xe4;</a>\n']
  ])('bleibt lesbar: %s', (_, text) => {
    expect(parseDocument(text)?.documentElement.nodeName).toBe('a')
  })

  it.each([
    ['einem Wagenrücklauf und einem Zeilenumbruch', '\r<![CDATA[]]>\n', '\n\n'],
    ['Entitäten', '&amp;<![CDATA[]]>amp;&#13;<![CDATA[]]>\n', '&amp;\r\n'],
    ['CDATA mit Inhalt', '<![CDATA[a]]><![CDATA[]]>b<![CDATA[]]><![CDATA[c]]>', 'abc'],
    [
      'Zeichen, die im Kommentar und im CDATA nur so aussehen',
      '<!--&a<![CDATA[]]>--><![CDATA[&a<![CDATA[]]>',
      '&a<![CDATA['
    ]
  ])('leeres CDATA zwischen %s ändert den Inhalt nicht', (_, content, expected) => {
    expect(parseDocument(`<a>${content}</a>`)?.documentElement.textContent).toBe(expected)
  })

  it('leeres CDATA setzt keine Entität zusammen', () => {
    expect(parseDocument('<a>&am<![CDATA[]]>p;</a>')).toBeUndefined()
  })

  it('leeres CDATA zwischen Text hält den Leser nicht auf', () => {
    const start = performance.now()
    const root = parseDocument(
      '<a>' + 'x<![CDATA[]]>y<d/>'.repeat(20_000) + '<![CDATA[<![CDATA[]]></a>'
    )?.documentElement
    expect(performance.now() - start).toBeLessThan(2_000)
    expect(root?.childNodes.length).toBe(40_001)
    expect(root?.textContent).toBe('xy'.repeat(20_000) + '<![CDATA[')
  }, 60_000)

  it('wird auch nahe der Grenze von 1 Mio. Zeichen gelesen', () => {
    const box = { x: 0, y: 0, width: 40, height: 40 }
    const definition = {
      id: 'Gross',
      name: 'Gross',
      nodes: count(5_000, (i) => ({ ...box, id: `n${i}`, kind: 'human' as const, name: 'x <! <?y -->' })),
      lanes: [],
      flows: []
    }
    const xml = writeBpmn(definition)
    if ('reason' in xml) throw new Error(xml.reason)
    expect(xml.text.length).toBeGreaterThan(700_000)
    expect(xml.text.length).toBeLessThan(1_000_000)
    expect(readBpmn(xml.text)).toMatchObject({ definition })
  }, 60_000)
})
