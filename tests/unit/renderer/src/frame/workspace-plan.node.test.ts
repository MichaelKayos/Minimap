/** Eine Vorlage übernehmen (app-rahmen/61): Mehr Inhalte als Plätze bekommen eigene Felder, nichts geht verloren. */
import { describe, expect, it } from 'vitest'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { fillWorkspace, workspaceUsage } from '@src/renderer/src/frame/workspace-plan'

const file = (path: string): Content => ({ kind: 'file', path })
const slot = { kind: 'pane' } as const
const one: StoredLayout = { root: slot, active: 0, durable: true }
const sideBySide: StoredLayout = {
  root: { kind: 'split', direction: 'row', children: [slot, slot], shares: [40, 60] },
  active: 0,
  durable: true
}
const three = split(
  split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md')),
  'p2',
  'right',
  'p3',
  file('c.md')
)

describe('fillWorkspace', () => {
  it('verteilt die Inhalte in Lesereihenfolge auf die Plätze', () => {
    const two = split(single('p1', file('a.md')), 'p1', 'right', 'p2', file('b.md'))
    expect(fillWorkspace(sideBySide, two)).toEqual({
      root: {
        kind: 'split',
        direction: 'row',
        children: [
          { kind: 'pane', content: file('a.md') },
          { kind: 'pane', content: file('b.md') }
        ],
        shares: [40, 60]
      },
      active: 1,
      durable: true
    })
  })

  it('hängt für überzählige Inhalte Felder rechts an, statt abzulehnen', () => {
    const filled = fillWorkspace(one, three)
    expect(filled.root).toEqual({
      kind: 'split',
      direction: 'row',
      children: [
        { kind: 'pane', content: file('a.md') },
        { kind: 'pane', content: file('b.md') },
        { kind: 'pane', content: file('c.md') }
      ],
      shares: [100 / 3, 100 / 3, 100 / 3]
    })
    expect(filled.active).toBe(2)
  })

  it('reiht in eine bestehende Zeile ein und behält ihre Verhältnisse', () => {
    const filled = fillWorkspace(sideBySide, three)
    expect(filled.root).toMatchObject({ kind: 'split', direction: 'row' })
    const root = filled.root as Extract<StoredLayout['root'], { kind: 'split' }>
    expect(root.children).toHaveLength(3)
    expect(root.shares.map((share) => Math.round(share * 10) / 10)).toEqual([26.7, 40, 33.3])
  })
})

describe('workspaceUsage', () => {
  it('zählt Plätze und belegte Felder, ohne eine Grenze zu setzen', () => {
    expect(workspaceUsage(one, three)).toEqual({ capacity: 1, used: 3 })
  })
})
