import { describe, expect, it } from 'vitest'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { otherScope, replacedReferences } from '@src/shared/whiteboards/transfer'

const node = (id: string, extra: Record<string, unknown>) => ({ id, x: 0, y: 0, width: 10, height: 10, ...extra })

describe('Übertragung: ersetzte Bezüge', () => {
  it('nennt je ersetztem Knoten Art und kurzen Namen, in der Reihenfolge des Boards', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('a', { type: 'file', file: 'C:\\Users\\luis\\geheim\\notiz.md' }),
        node('b', { type: 'text', text: 'bleibt' }),
        node('c', { type: 'link', url: 'file:///C:/privat.txt' }),
        node('d', { type: 'link', url: 'https://example.com/pfad?x=1' }),
        node('e', { type: 'text', text: 'Session Planung', minimap: { ref: { kind: 'session', id: 's' } } }),
        node('f', { type: 'group', label: 'Team', background: 'C:/privat/bild.png' })
      ] as CanvasDoc['nodes'],
      edges: []
    }

    expect(replacedReferences(doc, ['e', 'a', 'c', 'd', 'f'])).toEqual([
      { id: 'a', kind: 'file', label: 'notiz.md' },
      { id: 'c', kind: 'link', label: '' },
      { id: 'd', kind: 'link', label: 'example.com' },
      { id: 'e', kind: 'session', label: '' },
      { id: 'f', kind: 'file', label: 'bild.png' }
    ])
  })

  it('kürzt lange Namen und nennt höchstens 200 Bezüge', () => {
    const nodes = Array.from({ length: 250 }, (_, i) => node(`n${i}`, { type: 'file', file: `${'x'.repeat(300)}.md` }))
    const replaced = replacedReferences(
      { nodes, edges: [] } as unknown as CanvasDoc,
      nodes.map((n) => n.id)
    )
    expect(replaced).toHaveLength(200)
    expect(replaced[0]?.label).toHaveLength(120)
    expect(replaced[0]?.label.endsWith('…')).toBe(true)
  })

  it('kennt das Ziel: der jeweils andere Bereich', () => {
    expect(otherScope('project')).toBe('personal')
    expect(otherScope('personal')).toBe('project')
  })
})
