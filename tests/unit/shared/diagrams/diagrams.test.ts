// Diagramme ohne App: Diagrammdatei, Bilder jeder Sicht, Fokus und Story-Seite. Was für jeden Typ gilt, läuft über die
// Liste der Typen; ein neuer Typ ist damit ohne eigenen Test mitgeprüft.
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import type { DiagramProblem } from '@src/shared/diagrams/diagram-type'
import { DIAGRAM_FORMAT, readDiagramDocument, targetOf, type DiagramDocument } from '@src/shared/diagrams/document'
import { drawPicture, type Picture } from '@src/shared/diagrams/picture'
import { storyPage } from '@src/shared/diagrams/story-page'
import { DIAGRAM_THEMES, type DiagramTheme } from '@src/shared/diagrams/theme'
import { DIAGRAM_TYPES } from '@src/shared/diagrams/types'
import { DIAGRAM_WORDS } from '@src/shared/diagrams/words'
import { example as c4Example } from '../interactions/c4/c4.testutil'

const words = DIAGRAM_WORDS.de.picture

const fileWith = (content: Record<string, unknown>, more: Record<string, unknown> = {}) => ({
  format: DIAGRAM_FORMAT,
  title: 'Beispiel',
  revision: 'abc1234',
  diagrams: { main: content },
  ...more
})

function read(value: unknown): DiagramDocument {
  const document = readDiagramDocument(value)
  if ('reason' in document) throw new Error(`${document.rule} an ${document.path}`)
  return document
}

async function draw(
  document: DiagramDocument,
  view?: string,
  focus: string[] = [],
  theme: DiagramTheme = 'light'
): Promise<Picture | DiagramProblem> {
  const target = targetOf(document.diagrams, { diagram: 'main', view, focus })
  if ('reason' in target) return target
  return drawPicture(target, { words, theme, revision: document.revision })
}

async function picture(...args: Parameters<typeof draw>): Promise<Picture> {
  const drawn = await draw(...args)
  if ('reason' in drawn) throw new Error(`${drawn.rule} an ${drawn.path}`)
  return drawn
}

/** Wohlgeformt und ohne etwas, das nachlädt oder läuft. */
function expectStandalone({ svg }: Picture): void {
  const errors: string[] = []
  new DOMParser({ errorHandler: (_level: string, message: string) => errors.push(message) }).parseFromString(
    svg,
    'image/svg+xml'
  )
  expect(errors).toEqual([])
  expect(svg).not.toMatch(/<script|<foreignObject|<image|javascript:|https?:\/\/(?!www\.w3\.org\/)/i)
  expect(svg).not.toMatch(/<[^>]*\s(?:on[a-z]+|href|xlink:href)=/i)
}

describe('jeder Diagrammtyp', () => {
  it.each(DIAGRAM_TYPES.map((type) => [type.id, type] as const))(
    '%s: Das Beispiel der Anleitung ist gültig und in beiden Farben ein eigenständiges Bild je Sicht',
    async (id, type) => {
      const document = read(fileWith({ type: id, ...type.example }))
      for (const view of document.diagrams.get('main')?.views ?? [])
        for (const theme of DIAGRAM_THEMES) {
          const drawn = await picture(document, view.id, [], theme)
          expectStandalone(drawn)
          expect(await picture(document, view.id, [], theme)).toEqual(drawn)
        }
    }
  )
})

describe('Typ c4', () => {
  it('zeichnet alle sieben Sichten eines Modells mit jedem Element', async () => {
    const model = c4Example()
    const document = read(fileWith({ type: 'c4', ...model }))
    const diagram = document.diagrams.get('main')
    expect(diagram?.views).toHaveLength(7)
    for (const view of diagram?.views ?? []) {
      const drawn = await picture(document, view.id)
      expectStandalone(drawn)
      expect(drawn.svg).toContain(words.viewKind[view.kind as keyof typeof words.viewKind])
    }
  })

  it('nimmt Belege überall im Projekt an und weist Pfade hinaus ab', () => {
    const withSource = (source: string) =>
      readDiagramDocument(
        fileWith({
          type: 'c4',
          elements: [{ id: 'a', label: 'A', kind: 'system', description: 'A', source }],
          relations: [],
          views: [{ id: 'v', kind: 'context', title: 'A', scope: 'a', members: ['a'], links: [] }]
        })
      )
    for (const source of ['lib/main.py:1', '.github/workflows/ci.yml:3', 'app/[...slug]/page.tsx:9', 'README.md:1'])
      expect(withSource(source), source).not.toHaveProperty('reason')
    for (const source of [
      '../x.ts:1',
      'a/../../x.ts:1',
      '/etc/passwd:1',
      'C:/x.ts:1',
      'a\\b.ts:1',
      'a.ts',
      'a.ts:0',
      'a/:1'
    ])
      expect(withSource(source), source).toEqual({
        reason: 'invalid_input',
        path: '/diagrams/main/elements/0/source',
        rule: 'invalid_source'
      })
  })

  it('zeichnet eine Verbindung auf sich selbst im Systemkontext und im Ablauf', async () => {
    const scope = { scope: 'a', members: ['a'], links: ['r'] }
    const document = read(
      fileWith({
        type: 'c4',
        elements: [{ id: 'a', label: 'A', kind: 'system', description: 'A' }],
        relations: [{ id: 'r', from: 'a', to: 'a', label: 'prüft sich', protocol: 'intern' }],
        views: [
          { id: 'context', kind: 'context', title: 'A', ...scope },
          { id: 'steps', kind: 'dynamic', title: 'A', ...scope }
        ]
      })
    )
    expect((await picture(document, 'context')).svg).toContain('prüft sich')
    expect((await picture(document, 'steps')).svg).toContain('1. prüft sich')
  })
})

describe('Belege an Verbindungen', () => {
  it('strichelt eine Verbindung ohne Beleg und nennt sonst die Stelle', async () => {
    const document = read(fileWith({ type: 'c4', ...DIAGRAM_TYPES[0]?.example }))
    const { svg, links } = await picture(document, 'containers')
    const dashed = [...svg.matchAll(/<title>([^<]+) · [^<]*<\/title><polyline[^>]*stroke-dasharray/g)]
    expect(dashed.map((match) => match[1])).toEqual([
      'Customer → Storefront: puts goods in the cart · HTTPS',
      'Order API → Payment provider: charges the card · HTTPS'
    ])
    expect(links.find((link) => link.startsWith('Storefront'))).toMatch(/ · web\/main\.ts:1$/)
    expect(svg).toContain(words.legendAssumedLink)
  })
})

describe('Fokus', () => {
  const document = read(fileWith({ type: 'c4', ...DIAGRAM_TYPES[0]?.example }))
  const faint = (svg: string) =>
    [...svg.matchAll(/<g opacity="[^"]+"><title>([^<]+?)(?: ·|<)/g)].map((match) => match[1])

  it('nimmt alles andere zurück und lässt die Anordnung gleich', async () => {
    const [plain, focused] = [await picture(document, 'containers'), await picture(document, 'containers', ['orders'])]
    expect([focused.width, focused.height]).toEqual([plain.width, plain.height])
    expect(faint(plain.svg)).toEqual([])
    expect(faint(focused.svg)).toEqual([
      'Customer → Storefront: puts goods in the cart',
      'Order API → Payment provider: charges the card',
      'Customer',
      'Payment provider'
    ])
  })

  it('lässt den Text der abgeblendeten Teile stehen', async () => {
    const textsOf = (svg: string) =>
      [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((match) => match[1]?.replace(/<[^>]*>/g, '')).sort()
    const [plain, focused] = [await picture(document, 'containers'), await picture(document, 'containers', ['orders'])]
    expect(textsOf(focused.svg)).toEqual(textsOf(plain.svg))
  })

  it('nennt im Ablauf einen einzelnen Schritt', async () => {
    expect(faint((await picture(document, 'order', ['step:3'])).svg)).toEqual([
      '1. Customer → Storefront: puts goods in the cart',
      '2. Storefront → Order API: sends the order',
      'Customer',
      'Storefront'
    ])
    expect(await draw(document, 'order', ['step:4'])).toMatchObject({ path: '/focus/0', rule: 'unknown_part' })
  })
})

describe('Typ mermaid', () => {
  it('nennt die Zeile eines Fehlers im Quelltext', async () => {
    const document = read(fileWith({ type: 'mermaid', code: 'flowchart LR\n  a -->' }))
    expect(await draw(document)).toMatchObject({ reason: 'invalid_input', path: '/code', rule: 'syntax' })
    expect(await draw(read(fileWith({ type: 'mermaid', code: 'kein Diagramm' })))).toMatchObject({ rule: 'syntax' })
  })

  it('lässt aus dem Quelltext nichts Aktives ins Bild', async () => {
    const code = [
      'flowchart LR',
      '  a["<script>alert(1)</script><img src=x onerror=alert(1)>"] --> b["https://example.org"]',
      '  click a "javascript:alert(1)"',
      '  click b "https://example.org"'
    ].join('\n')
    const { svg } = await picture(read(fileWith({ type: 'mermaid', code })))
    expect(svg).not.toMatch(/<script|<img|<image|<a[\s>]|<[^>]*\shref=/i)
  })
})

describe('Diagrammdatei', () => {
  const content = { type: 'c4', ...DIAGRAM_TYPES[0]?.example }
  const step = { title: 'Eins', text: 'Text', diagram: 'main' }

  it.each([
    ['ein fremdes Format', { ...fileWith(content), format: 'x' }, '/format', 'allowed_value', ['minimap-diagrams/1']],
    [
      'einen unbekannten Typ',
      fileWith({ type: 'archimate' }),
      '/diagrams/main/type',
      'unknown_type',
      ['c4', 'mermaid']
    ],
    [
      'ein unbekanntes Diagramm',
      fileWith(content, { story: [{ ...step, diagram: 'x' }] }),
      '/story/0/diagram',
      'unknown_diagram',
      ['main']
    ],
    [
      'eine unbekannte Sicht',
      fileWith(content, { story: [{ ...step, view: 'x' }] }),
      '/story/0/view',
      'unknown_view',
      ['context', 'containers', 'order']
    ],
    [
      'ein Teil, das die Sicht nicht zeigt',
      fileWith(content, { story: [{ ...step, focus: ['web'] }] }),
      '/story/0/focus/0',
      'unknown_part',
      ['customer', 'shop', 'payments', 'buys', 'charges']
    ]
  ])('weist %s mit Stelle, Regel und gültigen Werten ab', (_name, value, path, rule, allowed) => {
    expect(readDiagramDocument(value)).toEqual({ reason: 'invalid_input', path, rule, allowed })
  })

  it('nennt ein unbekanntes Feld mit den erlaubten', () => {
    expect(readDiagramDocument(fileWith(content, { story: [{ ...step, body: 'x' }] }))).toEqual({
      reason: 'invalid_input',
      path: '/story/0/body',
      rule: 'unknown_field',
      field: 'body',
      allowed: ['title', 'text', 'diagram', 'view', 'focus']
    })
    const relation = { id: 'r', from: 'web', to: 'api', label: 'ruft', protocol: 'HTTP', technology: 'x' }
    expect(readDiagramDocument(fileWith({ ...content, relations: [relation] }))).toMatchObject({
      path: '/diagrams/main/relations/0/technology',
      rule: 'unknown_field',
      field: 'technology',
      allowed: ['id', 'from', 'to', 'label', 'protocol', 'source']
    })
  })

  it('nennt zu einem Endpunkt die Elemente und zu einer Grenze beide Seiten', () => {
    const relation = { id: 'r', from: 'web', to: 'x', label: 'ruft', protocol: 'HTTP' }
    expect(readDiagramDocument(fileWith({ ...content, relations: [relation] }))).toMatchObject({
      path: '/diagrams/main/relations/0/to',
      rule: 'unknown_endpoint',
      allowed: ['customer', 'shop', 'payments', 'web', 'api']
    })
    const view = { id: 'v', kind: 'container', title: 'V', scope: 'payments', members: ['web'], links: [] }
    expect(readDiagramDocument(fileWith({ ...content, views: [view] }))).toMatchObject({
      path: '/diagrams/main/views/0/members/0',
      rule: 'outside_boundary',
      boundary: { view: 'payments', part: 'shop' }
    })
  })
})

describe('Story-Seite', () => {
  const drawn = { svg: '<svg/>', width: 10, height: 5, about: 'Bild <i>', parts: ['a'], links: ['A → B: <liest>'] }
  const step = {
    text: 'a & b',
    sources: [{ label: 'A', source: 'README.md:1' }]
  }
  const pageOf = (theme?: DiagramTheme, titles = ['<b>1</b>']) =>
    storyPage(
      {
        title: 'T</title><script>',
        language: 'de',
        steps: titles.map((title) => ({
          ...step,
          title,
          pictures: theme ? { [theme]: drawn } : { light: drawn, dark: drawn }
        }))
      },
      DIAGRAM_WORDS.de.story,
      theme
    )

  it('trägt ohne Farbschema beide Bilder und folgt dem System des Lesers', () => {
    expect(pageOf()).toMatch(/<source[^>]+prefers-color-scheme: ?dark/)
    expect(pageOf('light')).not.toContain('prefers-color-scheme')
  })

  it('nennt alle Schritte in der Übersicht und die Verbindungen als Text', () => {
    const page = pageOf('light', ['Eins', 'Zwei'])
    expect(page).toContain('<a href="#2">Zwei</a>')
    expect(page).toContain('A → B: &lt;liest&gt;')
  })

  it('trägt alles in sich und maskiert den Text', () => {
    const page = pageOf('light')
    expect(page).toContain('&lt;b&gt;1&lt;/b&gt;')
    expect(page).toContain('Schritt 1 von 1')
    expect(page).toContain('<code>README.md:1</code>')
    expect(page.match(/<script/g)).toHaveLength(1)
    expect(page).not.toMatch(/https?:/)
  })
})
