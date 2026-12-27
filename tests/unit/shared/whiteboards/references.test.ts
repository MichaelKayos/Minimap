import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '@src/shared/canvas/model'
import {
  carryReferences,
  fileReferences,
  isSharablePath,
  isWebLink,
  NEUTRAL_POLICY,
  type ReferencePolicy
} from '@src/shared/whiteboards/references'

const box = { x: 10, y: 20, width: 200, height: 80 }
const node = (id: string, fields: Partial<CanvasNode>): CanvasNode => ({ id, type: 'text', ...box, ...fields })

// Das Ziel erreicht nur `docs/plan.md` und `.scratch/a/issues/01.md`.
const reachable = new Set(['docs/plan.md', '.scratch/a/issues/01.md'])
const policy: ReferencePolicy = {
  file: (path) => (isSharablePath(path) && reachable.has(path) ? path : undefined),
  link: isWebLink
}

function board(nodes: CanvasNode[], extra: Partial<CanvasDoc> = {}): CanvasDoc {
  return { nodes, edges: [{ id: 'e1', fromNode: nodes[0]?.id ?? '', toNode: nodes.at(-1)?.id ?? '' }], ...extra }
}

describe('Bezüge behalten oder neutralisieren', () => {
  it('behält Text, erreichbare Dateien, Tickets und Links ins Web unverändert', () => {
    const doc = board([
      node('t', { text: 'Ziele', color: '4' }),
      node('f', { type: 'file', file: 'docs/plan.md' }),
      node('k', { type: 'file', file: '.scratch/a/issues/01.md', minimap: { ref: { kind: 'ticket' } } }),
      node('l', { type: 'link', url: 'https://example.org/x' })
    ])
    const carried = carryReferences(doc, policy)
    expect(carried.neutral).toEqual([])
    expect(carried.doc.nodes).toEqual(doc.nodes)
    expect(carried.doc.edges).toEqual(doc.edges)
  })

  it('macht Sessions, unerreichbare, absolute und private Dateien und lokale Links zu leeren Platzhaltern', () => {
    const doc = board([
      node('s', { text: 'Session „Plan“', minimap: { ref: { kind: 'session', id: 'abc-123' }, style: 'x' } }),
      node('m', { type: 'file', file: 'docs/fehlt.md', color: '2' }),
      node('a', { type: 'file', file: 'C:/Users/luis/AppData/Minimap/whiteboards/x.md' }),
      node('p', { type: 'file', file: '/home/luis/.config/minimap/notes.md' }),
      node('e', { type: 'file', file: '.env' }),
      node('u', { type: 'file', file: '../anderes/plan.md' }),
      node('l', { type: 'link', url: 'file:///C:/Users/luis/geheim.txt' })
    ])
    const carried = carryReferences(doc, policy)
    expect(carried.neutral).toEqual(['s', 'm', 'a', 'p', 'e', 'u', 'l'])
    for (const placeholder of carried.doc.nodes) {
      expect(placeholder).toMatchObject({ type: 'text', text: '', ...box })
      expect(placeholder).not.toHaveProperty('file')
      expect(placeholder).not.toHaveProperty('url')
    }
    // Farbe und übrige Erweiterungen bleiben, der Bezug nicht.
    expect(carried.doc.nodes[0]?.['minimap']).toEqual({ style: 'x' })
    expect(carried.doc.nodes[1]?.color).toBe('2')
    const text = JSON.stringify(carried.doc)
    for (const secret of ['abc-123', 'Plan', 'luis', 'fehlt', '.env', 'anderes']) expect(text).not.toContain(secret)
    // Die Verbindung bleibt, weil die IDs bleiben.
    expect(carried.doc.edges).toEqual(doc.edges)
  })

  it('lässt persönliche Ausgaben, Freigaben und Regeln an Knoten, Kanten und Board weg', () => {
    const doc: CanvasDoc = {
      nodes: [node('t', { text: 'A', minimap: { outputs: ['x'], approvals: { a: 1 }, shape: 'round' } })],
      edges: [{ id: 'e', fromNode: 't', toNode: 't', minimap: { rules: [{ run: 'x' }], assignment: 'u' } }],
      metadata: { version: '1.0-1.0', minimap: { sessions: ['s1'], jobs: [], theme: 'grid' } }
    }
    const carried = carryReferences(doc, policy)
    expect(carried.doc.nodes[0]?.['minimap']).toEqual({ shape: 'round' })
    expect(carried.doc.edges[0]).not.toHaveProperty('minimap')
    expect(carried.doc.metadata).toEqual({ version: '1.0-1.0', minimap: { theme: 'grid' } })
  })

  it.each(['permissions', 'inbox', 'roles', 'tickets'])('lässt `%s` an Knoten, Kanten und Board weg', (key) => {
    const minimap = { [key]: ['geheim'], style: 'x' }
    const doc: CanvasDoc = {
      nodes: [node('t', { text: 'A', minimap })],
      edges: [{ id: 'e', fromNode: 't', toNode: 't', minimap }],
      metadata: { minimap }
    }
    const carried = carryReferences(doc, policy).doc
    expect(carried.nodes[0]?.['minimap']).toEqual({ style: 'x' })
    expect(carried.edges[0]?.['minimap']).toEqual({ style: 'x' })
    expect(carried.metadata).toEqual({ minimap: { style: 'x' } })
  })

  it('lässt die Seite des Originals weg: Die Kopie gehört zu keiner Seite und keiner Session', () => {
    const page = { title: 'Session „Plan“', view: { kind: 'session', id: 'abc-123' } }
    const doc: CanvasDoc = { nodes: [], edges: [], metadata: { minimap: { version: 1, page, strokes: [{ id: 's' }] } } }
    const carried = carryReferences(doc, policy)
    expect(carried.doc.metadata).toEqual({ minimap: { version: 1, strokes: [{ id: 's' }] } })
  })

  it('behält einen Bezug nur als Ticket an einem bleibenden Dateiknoten', () => {
    const doc = board([
      node('f', { type: 'file', file: 'docs/plan.md', minimap: { ref: { kind: 'session', id: 'sess-9' } } }),
      node('t', { text: 'x', minimap: { ref: { kind: 'job', id: 'job-7' }, style: 'y' } })
    ])
    const carried = carryReferences(doc, policy)
    expect(carried.neutral).toEqual([])
    expect(carried.doc.nodes[0]).not.toHaveProperty('minimap')
    expect(carried.doc.nodes[1]?.['minimap']).toEqual({ style: 'y' })
    expect(JSON.stringify(carried.doc)).not.toMatch(/sess-9|job-7/)
  })

  it('prüft das Hintergrundbild einer Gruppe wie einen Dateibezug', () => {
    const doc = board([
      node('g1', { type: 'group', background: 'C:/Users/luis/bild.png', backgroundStyle: 'cover' }),
      node('g2', { type: 'group', background: 'docs/plan.md', backgroundStyle: 'cover' })
    ])
    expect(fileReferences(doc)).toEqual(['C:/Users/luis/bild.png', 'docs/plan.md'])
    const carried = carryReferences(doc, policy)
    // Die Gruppe bleibt, ihr Bild fällt weg: Die Vorschau nennt es.
    expect(carried.neutral).toEqual(['g1'])
    expect(carried.doc.nodes[0]).toMatchObject({ type: 'group' })
    expect(carried.doc.nodes[0]).not.toHaveProperty('background')
    expect(carried.doc.nodes[0]).not.toHaveProperty('backgroundStyle')
    expect(carried.doc.nodes[1]).toMatchObject({ background: 'docs/plan.md', backgroundStyle: 'cover' })
  })

  it('macht Datei- und Linkknoten ohne Pfad oder Adresse zu Platzhaltern', () => {
    const doc = board([node('f', { type: 'file' }), node('l', { type: 'link' })])
    const carried = carryReferences(doc, { file: (path) => path, link: () => true })
    expect(carried.neutral).toEqual(['f', 'l'])
    expect(carried.doc.nodes).toEqual([node('f', { text: '' }), node('l', { text: '' })])
  })

  it('nimmt Links und Gruppen den Bezug und lässt ihre übrige Erweiterung', () => {
    const minimap = { ref: { kind: 'ticket' }, style: 'x' }
    const doc = board([
      node('l', { type: 'link', url: 'https://example.org', minimap }),
      node('g', { type: 'group', label: 'Plan', minimap })
    ])
    const carried = carryReferences(doc, policy)
    expect(carried.neutral).toEqual([])
    expect(carried.doc.nodes).toEqual([
      node('l', { type: 'link', url: 'https://example.org', minimap: { style: 'x' } }),
      node('g', { type: 'group', label: 'Plan', minimap: { style: 'x' } })
    ])
  })

  it('lässt von einem unerreichbaren Ticket weder Pfad noch Bezug stehen', () => {
    const doc = board([node('k', { type: 'file', file: 'fehlt.md', minimap: { ref: { kind: 'ticket' }, style: 'x' } })])
    const carried = carryReferences(doc, policy)
    expect(carried.neutral).toEqual(['k'])
    expect(carried.doc.nodes).toEqual([node('k', { text: '', minimap: { style: 'x' } })])
  })

  it('verändert das Board der Quelle nicht', () => {
    const doc = board([node('s', { text: 'x', minimap: { ref: { kind: 'session', id: 'id' } } })])
    const before = structuredClone(doc)
    carryReferences(doc, policy)
    expect(doc).toEqual(before)
  })

  it('übernimmt den umgerechneten Pfad, den die Politik nennt', () => {
    const doc = board([node('f', { type: 'file', file: 'plan.md' })])
    const carried = carryReferences(doc, { file: (path) => `vault/${path}`, link: () => false })
    expect(carried.doc.nodes[0]?.file).toBe('vault/plan.md')
  })

  it('ohne Projektbezüge bleiben nur Links ins Web', () => {
    const doc = board([
      node('f', { type: 'file', file: 'docs/plan.md' }),
      node('l', { type: 'link', url: 'https://example.org' })
    ])
    expect(carryReferences(doc, NEUTRAL_POLICY).neutral).toEqual(['f'])
  })

  it('nennt jeden Dateipfad einmal', () => {
    const doc = board([
      node('a', { type: 'file', file: 'x.md' }),
      node('b', { type: 'file', file: 'x.md' }),
      node('c', { text: 'y' })
    ])
    expect(fileReferences(doc)).toEqual(['x.md'])
  })

  it('erkennt teilbare Pfade', () => {
    expect(isSharablePath('docs/a.md')).toBe(true)
    expect(isSharablePath('./docs/a.md')).toBe(true)
    expect(isSharablePath('docs\\a.md')).toBe(true)
    for (const path of ['', '/etc/x', 'C:\\x', '~/x', 'a/../b', '.git/config', 'a/.env.local', 'settings.local.json'])
      expect(isSharablePath(path), path).toBe(false)
  })

  it('teilt keine Unterhaltungen der Inbox, die Git ignoriert', () => {
    for (const path of ['.minimap/chats', '.minimap/chats/t1/m1.md', './.minimap/chats/a.md', '.Minimap\\Chats\\a.md'])
      expect(isSharablePath(path), path).toBe(false)
    for (const path of ['.minimap/agents/a.md', '.minimap/chats.md', 'docs/chats/a.md'])
      expect(isSharablePath(path), path).toBe(true)
  })
})
