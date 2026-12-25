import { describe, expect, it } from 'vitest'
import { fileOf, ticketCopyOf, worktreeFileOf } from '@src/renderer/src/frame/content-queries'
import { next, type ViewEvent } from '@src/renderer/src/frame/view-reducer'
import { panes, type Content } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { openView } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

// Die Worktree-Kopie eines Tickets in einem Feld (worktree-management/23): ein eigener Inhalt, nie die Datei der Umgebung.
const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const file = (path: string): Content => ({ kind: 'file', path })
const copy = (path: string, worktree = '/repo.worktrees/alpha'): Content => ({ kind: 'ticketCopy', path, worktree })
/** `base` im Feld `p1`, `content` rechts daneben in `p2`. */
const split = (base: Content, content: Content, active: 'base' | 'beside' = 'beside'): View =>
  openView(base, { side: 'right', content, active })
const fresh = (view: View): string => (view.kind === 'open' ? `p${panes(view.layout).length + 1}` : 'p1')

const transitions: [string, View, ViewEvent, View][] = [
  [
    'Worktree-Kopie, die schon im anderen Feld steht: Es wird aktiv',
    split(terminal('a'), copy('x.md'), 'base'),
    { type: 'open', content: copy('x.md'), edge: 'right' },
    split(terminal('a'), copy('x.md'))
  ],
  [
    'Kopie desselben Tickets aus einem anderen Worktree: ein eigenes Feld, nicht das alte',
    split(terminal('a'), copy('x.md'), 'base'),
    { type: 'open', content: copy('x.md', '/repo.worktrees/beta'), edge: 'right' },
    {
      kind: 'open',
      layout: {
        root: {
          kind: 'split',
          direction: 'row',
          children: [
            { kind: 'pane', id: 'p1', content: terminal('a') },
            { kind: 'pane', id: 'p3', content: copy('x.md', '/repo.worktrees/beta') },
            { kind: 'pane', id: 'p2', content: copy('x.md') }
          ],
          shares: [25, 25, 50]
        },
        active: 'p3'
      }
    }
  ],
  [
    'Worktree-Kopie neben derselben Datei im Hauptordner: ein eigenes Feld',
    split(terminal('a'), file('x.md'), 'base'),
    { type: 'split', edge: 'bottom', pane: 'p1', content: copy('x.md') },
    {
      kind: 'open',
      layout: {
        root: {
          kind: 'split',
          direction: 'row',
          children: [
            {
              kind: 'split',
              direction: 'column',
              children: [
                { kind: 'pane', id: 'p1', content: terminal('a') },
                { kind: 'pane', id: 'p3', content: copy('x.md') }
              ],
              shares: [50, 50]
            },
            { kind: 'pane', id: 'p2', content: file('x.md') }
          ],
          shares: [50, 50]
        },
        active: 'p3'
      }
    }
  ]
]

describe('next mit der Worktree-Kopie eines Tickets (worktree-management/23)', () => {
  it.each(transitions)('%s', (_name, before, event, after) => {
    expect(next(before, event, fresh(before))).toEqual(after)
  })

  it('ist keine Datei der Umgebung: Speichern, Menü und Explorer meinen sie nie', () => {
    expect(fileOf(copy('x'))).toBeUndefined()
    expect(ticketCopyOf(copy('x'))).toEqual(copy('x'))
    expect(ticketCopyOf(file('x'))).toBeUndefined()
  })
})

// Programmcode eines Worktrees neben dem Ordner, nur lesend (worktree-management/16): wie die Kopie ein eigener Inhalt.
describe('Datei eines Worktrees in einem Feld', () => {
  const code = (path: string, worktree = '/repo.worktrees/alpha'): Content => ({ kind: 'worktreeFile', path, worktree })

  it('steht sie schon im anderen Feld, wird es aktiv', () => {
    const before = split(terminal('a'), code('src/main.ts'), 'base')
    expect(next(before, { type: 'open', content: code('src/main.ts'), edge: 'right' }, fresh(before))).toEqual(
      split(terminal('a'), code('src/main.ts'))
    )
  })

  it('ist weder die Datei der Umgebung noch die Kopie eines Tickets', () => {
    const view = split(terminal('a'), code('x.md'))
    const pane = view.kind === 'open' ? panes(view.layout)[1] : undefined
    expect(fileOf(pane?.content)).toBeUndefined()
    expect(ticketCopyOf(pane?.content)).toBeUndefined()
    expect(worktreeFileOf(pane?.content)).toEqual(code('x.md'))
  })
})
