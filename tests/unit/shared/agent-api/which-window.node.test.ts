import { describe, expect, it } from 'vitest'
import { whichWindow, type WhichWindow, type WindowCandidate } from '@src/shared/agent-api/which-window'

const windows: WindowCandidate[] = [
  { windowId: 'window-1', environment: '/repo', focusedAt: 2 },
  { windowId: 'window-2', environment: '/repo', focusedAt: 5 },
  { windowId: 'window-3', environment: '/other', focusedAt: 9 }
]
const window = (windowId: string): WhichWindow => ({ window: { kind: 'window', windowId } })

/** [Fall, Umgebung, Fenster, genannte Kennung, Ergebnis] */
const table: [string, string, WindowCandidate[], string | undefined, WhichWindow][] = [
  ['genannte Kennung der Umgebung', '/repo', windows, 'window-1', window('window-1')],
  ['genannte Kennung einer anderen Umgebung', '/repo', windows, 'window-3', { reason: 'outside-scope' }],
  ['unbekannte Kennung', '/repo', windows, 'window-9', { reason: 'no-window' }],
  ['ohne Kennung: das zuletzt fokussierte der Umgebung', '/repo', windows, undefined, window('window-2')],
  [
    'ohne Kennung, nie fokussiert: das erste der Umgebung',
    '/repo',
    windows.map((one) => ({ ...one, focusedAt: 0 })),
    undefined,
    window('window-1')
  ],
  ['ohne Kennung, kein Fenster der Umgebung', '/leer', windows, undefined, { reason: 'no-window' }],
  ['ohne Kennung, gar kein Fenster', '/repo', [], undefined, { reason: 'no-window' }]
]

describe('whichWindow', () => {
  it.each(table)('%s', (_case, environment, candidates, requested, expected) => {
    expect(whichWindow(environment, candidates, requested)).toEqual(expected)
  })
})
