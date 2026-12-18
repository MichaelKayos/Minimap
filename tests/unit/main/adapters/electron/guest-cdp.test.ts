import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CAPTURE_LIMIT_MS,
  CDP_LIMIT_MS,
  createCdpGate,
  elementFacts,
  nodeAnswers,
  pngSize,
  type AxNode
} from '@src/main/adapters/electron/guest-cdp'

describe('Aufrufe an CDP mit Zeitgrenze und Abbruch (Spike 03)', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('hat 2 s für CDP und 3 s für eine Aufnahme', () => {
    expect([CDP_LIMIT_MS, CAPTURE_LIMIT_MS]).toEqual([2000, 3000])
  })

  it('gibt die Antwort weiter und macht aus einem Fehler failed', async () => {
    const gate = createCdpGate()
    await expect(gate.run(async () => ({ backendNodeId: 3 }), CDP_LIMIT_MS)).resolves.toEqual({ backendNodeId: 3 })
    await expect(gate.run(() => Promise.reject(new Error('No node')), CDP_LIMIT_MS)).resolves.toEqual({
      reason: 'failed'
    })
    await expect(
      gate.run(() => {
        throw new Error('sofort')
      }, CDP_LIMIT_MS)
    ).resolves.toEqual({ reason: 'failed' })
  })

  it('endet nach der Zeitgrenze mit timeout, wenn der Gast nicht antwortet', async () => {
    const gate = createCdpGate()
    const answer = gate.run(() => new Promise<object>(() => {}), CDP_LIMIT_MS)
    await vi.advanceTimersByTimeAsync(CDP_LIMIT_MS - 1)
    let settled = false
    void answer.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await expect(answer).resolves.toEqual({ reason: 'timeout' })
  })

  it('beendet laufende Aufrufe nach einem Absturz sofort mit crashed, statt sie hängen zu lassen', async () => {
    const gate = createCdpGate()
    const first = gate.run(() => new Promise<object>(() => {}), CDP_LIMIT_MS)
    const second = gate.run(() => new Promise<object>(() => {}), CAPTURE_LIMIT_MS)
    gate.abort('crashed')
    await expect(Promise.all([first, second])).resolves.toEqual([{ reason: 'crashed' }, { reason: 'crashed' }])
    // Ein später Abbruch trifft nichts mehr; eine späte Antwort ebenso nicht.
    gate.abort('gone')
    expect(vi.getTimerCount()).toBe(0)
  })
})

/** Der Baum aus Spike 03: Knopf und gefülltes Eingabefeld in `main` in `navigation`. */
const axNodes: AxNode[] = [
  { nodeId: '1', role: { value: 'RootWebArea' }, name: { value: 'Kunden' }, backendDOMNodeId: 1 },
  { nodeId: '3', parentId: '1', ignored: true, role: { value: 'none' }, backendDOMNodeId: 3 },
  { nodeId: '7', parentId: '3', role: { value: 'navigation' }, name: { value: 'Hauptnavigation' } },
  { nodeId: '2', parentId: '7', role: { value: 'main' }, name: { value: '' }, backendDOMNodeId: 2 },
  { nodeId: '6', parentId: '2', role: { value: 'generic' }, backendDOMNodeId: 6 },
  { nodeId: '8', parentId: '6', role: { value: 'button' }, name: { value: 'Kunde anlegen' }, backendDOMNodeId: 8 },
  // Der Accessibility-Baum liefert den Wert des Feldes mit; er darf nie herauskommen.
  {
    nodeId: '9',
    parentId: '6',
    role: { value: 'textbox' },
    name: { value: 'Passwort' },
    backendDOMNodeId: 9,
    value: { value: 'geheim' }
  } as AxNode
]

describe('Fakten eines Elements (describe)', () => {
  const computed = [
    { name: 'display', value: 'inline-flex' },
    { name: 'margin-top', value: '4px' },
    { name: 'cursor', value: 'pointer' },
    { name: 'font-size', value: '13.3333px' }
  ]

  it('liefert Rolle, Name, Test-ID, Vorfahren, Box-Modell und Layout-Stilsatz', () => {
    expect(
      elementFacts({
        backendNodeId: 8,
        node: { localName: 'button', attributes: ['id', 'neu', 'data-testid', 'kunde-anlegen'] },
        axNodes,
        border: [45, 65, 245, 65, 245, 113, 45, 113],
        computed
      })
    ).toEqual({
      role: 'button',
      name: 'Kunde anlegen',
      testId: 'kunde-anlegen',
      ancestors: [
        { role: 'main', name: '' },
        { role: 'navigation', name: 'Hauptnavigation' }
      ],
      box: { x: 45, y: 65, width: 200, height: 48 },
      styles: { display: 'inline-flex', 'margin-top': '4px', 'font-size': '13.3333px' }
    })
  })

  it('verwirft den Wert eines gefüllten Eingabefelds', () => {
    const facts = elementFacts({
      backendNodeId: 9,
      node: { localName: 'input', attributes: ['type', 'password'] },
      axNodes,
      border: [0, 0, 10, 0, 10, 10, 0, 10],
      computed: []
    })
    expect(facts).toMatchObject({ role: 'textbox', name: 'Passwort' })
    expect(facts).not.toHaveProperty('testId')
    expect(JSON.stringify(facts)).not.toContain('geheim')
  })

  it('nimmt höchstens drei Vorfahren, kürzt lange Namen und fällt ohne Baum auf den Tag zurück', () => {
    const deep: AxNode[] = [
      { nodeId: 'a', role: { value: 'region' }, name: { value: 'A' } },
      { nodeId: 'b', parentId: 'a', role: { value: 'list' }, name: { value: 'B' } },
      { nodeId: 'c', parentId: 'b', role: { value: 'listitem' }, name: { value: 'C' } },
      { nodeId: 'd', parentId: 'c', role: { value: 'group' }, name: { value: 'D' } },
      { nodeId: 'e', parentId: 'd', role: { value: 'link' }, name: { value: 'x'.repeat(300) }, backendDOMNodeId: 5 }
    ]
    const facts = elementFacts({ backendNodeId: 5, node: {}, axNodes: deep, border: [], computed: [] })
    expect(facts.ancestors.map(({ role }) => role)).toEqual(['group', 'listitem', 'list'])
    expect(facts.name).toHaveLength(120)
    expect(facts.name.endsWith('…')).toBe(true)
    expect(facts.box).toEqual({ x: 0, y: 0, width: 0, height: 0 })
    expect(
      elementFacts({ backendNodeId: 1, node: { localName: 'div' }, axNodes: [], border: [], computed: [] }).role
    ).toBe('div')
  })
})

describe('Größe einer Aufnahme', () => {
  it('liest Breite und Höhe aus dem Kopf der PNG-Datei', () => {
    const png = new Uint8Array(24)
    const view = new DataView(png.buffer)
    view.setUint32(16, 400)
    view.setUint32(20, 96)
    expect(pngSize(png)).toEqual({ width: 400, height: 96 })
    expect(pngSize(new Uint8Array(3))).toEqual({ width: 0, height: 0 })
  })
})

describe('Beschreibung eines Knotens ohne Box (design-studio/19, S13)', () => {
  const node = { tabId: 't1', documentEpoch: 1, backendNodeId: 7 }
  const answering =
    (box: object) =>
    async <T extends object>(_document: unknown, method: string): Promise<T> => {
      if (method === 'DOM.describeNode') return { node: { localName: 'button' } } as T
      if (method === 'Accessibility.getPartialAXTree') return { nodes: [] } as T
      return box as T
    }

  it('liefert einen gefundenen, aber verborgenen Knoten ohne Rahmen statt einer Ablehnung', async () => {
    const answers = await nodeAnswers(answering({ reason: 'failed' }), node)
    expect(answers).toEqual({ node: { localName: 'button' }, axNodes: [], border: [] })
  })

  it('bricht bei Zeitüberschreitung oder veraltetem Dokument weiter ab', async () => {
    expect(await nodeAnswers(answering({ reason: 'timeout' }), node)).toEqual({ reason: 'timeout' })
    expect(await nodeAnswers(answering({ reason: 'stale-document' }), node)).toEqual({ reason: 'stale-document' })
  })
})
