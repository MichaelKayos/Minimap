/** Grenzen der gemerkten Anordnung (app-rahmen/43): Was die App bauen kann, muss sich merken lassen. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { app } from '@src/shared/contract/app'
import { MAX_STORED_PANES, storedLayout, type StoredNode } from '@src/shared/contract/stored-layout'

const pane = (at: number): StoredNode => ({ kind: 'pane', content: { kind: 'file', path: `f${at}.md` } })

/** Immer das neueste Feld abwechselnd rechts und darunter geteilt: jede Teilung eine Ebene tiefer. */
function alternating(count: number): StoredNode {
  let node = pane(count - 1)
  for (let at = count - 2; at >= 0; at -= 1) {
    node = {
      kind: 'split',
      direction: at % 2 ? 'column' : 'row',
      children: [pane(at), node],
      shares: [50, 50]
    }
  }
  return node
}

/** `count` Felder nebeneinander in einer Teilung, etwa Spalten am äußeren Rand. */
function flat(count: number): StoredNode {
  return {
    kind: 'split',
    direction: 'row',
    children: Array.from({ length: count }, (_none, at) => pane(at)),
    shares: Array.from({ length: count }, () => 100 / count)
  }
}

describe('Gemerkte Anordnung: Grenzen', () => {
  it('nimmt eine tief verschachtelte Anordnung mit 40 Feldern an', () => {
    expect(v.is(storedLayout, { root: alternating(40), active: 39 })).toBe(true)
  })

  it('nimmt 100 Spalten nebeneinander an', () => {
    expect(v.is(storedLayout, { root: flat(100), active: 0 })).toBe(true)
  })

  it('nimmt bis MAX_STORED_PANES Felder an, auch ganz verschachtelt, und weist mehr ab', () => {
    expect(v.is(storedLayout, { root: alternating(MAX_STORED_PANES), active: 0 })).toBe(true)
    expect(v.is(storedLayout, { root: flat(MAX_STORED_PANES + 1), active: 0 })).toBe(false)
  })

  it('weist einen übertiefen Baum vor der rekursiven Prüfung ab', () => {
    expect(v.safeParse(storedLayout, { root: alternating(6000), active: 0 }).success).toBe(false)
  })

  it('fragt nach so vielen fehlenden Dateien, wie eine Anordnung haben kann', () => {
    const paths = Array.from({ length: MAX_STORED_PANES }, (_none, at) => `f${at}.md`)
    expect(v.safeParse(app.missingFiles.input, paths).success).toBe(true)
  })
})
