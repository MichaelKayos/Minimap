import { describe, expect, it } from 'vitest'
import { decideBinding, type CheckoutFacts, type KnownCheckout } from '@src/shared/work-contexts/binding'

const main: CheckoutFacts = {
  kind: 'git',
  path: '/p/main',
  folder: 'f-main',
  anchor: 'g-1',
  anchorPath: '/p/main/.git'
}
const stored: KnownCheckout = {
  checkoutId: 'c-1',
  projectId: 'p-1',
  path: '/p/main',
  folder: 'f-main',
  anchor: 'g-1',
  anchorPath: '/p/main/.git'
}
const project = { projectId: 'p-1', anchor: 'g-1', anchorPath: '/p/main/.git' }

describe('decideBinding', () => {
  it('erkennt eine bekannte Arbeitskopie am selben Ort wieder', () => {
    expect(decideBinding(main, { byPath: stored, byAnchor: project })).toEqual({
      kind: 'known',
      projectId: 'p-1',
      checkoutId: 'c-1'
    })
  })
  it('lässt einen verknüpften Worktree des unverschobenen Repositorys dem Projekt beitreten', () => {
    const linked = { ...main, path: '/p/wt', folder: 'f-wt' }
    expect(decideBinding(linked, { byAnchor: project })).toEqual({ kind: 'join', projectId: 'p-1' })
  })
  it('legt für einen unabhängigen Klon oder einen neuen Ordner ein neues Projekt an', () => {
    expect(decideBinding({ ...main, path: '/p/clone', folder: 'f-c', anchor: 'g-2' }, {})).toEqual({ kind: 'new' })
  })
  it('verbindet einen am alten Pfad neu angelegten Ordner nicht automatisch', () => {
    expect(decideBinding({ ...main, folder: 'f-neu', anchor: 'g-9' }, { byPath: stored })).toEqual({
      kind: 'unclear',
      cause: 'path-reused'
    })
    expect(decideBinding({ ...main, anchor: 'g-9' }, { byPath: stored })).toEqual({
      kind: 'unclear',
      cause: 'path-reused'
    })
    expect(decideBinding({ ...main, anchorPath: '/q/.git' }, { byPath: stored })).toEqual({
      kind: 'unclear',
      cause: 'path-reused'
    })
  })
  it('verbindet einen umgezogenen Ordner oder ein verschobenes Repository nicht automatisch', () => {
    expect(decideBinding({ ...main, path: '/neu/main' }, { byFolder: stored })).toEqual({
      kind: 'unclear',
      cause: 'moved'
    })
    const linked = { ...main, path: '/p/wt', folder: 'f-wt', anchorPath: '/neu/main/.git' }
    expect(decideBinding(linked, { byAnchor: project })).toEqual({ kind: 'unclear', cause: 'moved' })
  })
  it('erkennt denselben Ordner wieder, wenn nur das Laufwerk eine neue Nummer hat', () => {
    const before = { ...stored, folder: '2050:7:1796', anchor: '2050:8:1796' }
    const now = { ...main, folder: '2066:7:1796', anchor: '2066:8:1796' }
    expect(decideBinding(now, { byPath: before })).toEqual({ kind: 'known', projectId: 'p-1', checkoutId: 'c-1' })
    const reused = { kind: 'unclear', cause: 'path-reused' }
    // Andere Dateinummer, andere Anlegezeit oder gar keine: ein anderer Ordner, soweit sich das sagen lässt.
    expect(decideBinding({ ...now, folder: '2066:9:1796' }, { byPath: before })).toEqual(reused)
    expect(decideBinding({ ...now, anchor: '2066:8:1797' }, { byPath: before })).toEqual(reused)
    const timeless = { ...before, folder: '2050:7:0' }
    expect(decideBinding({ ...now, folder: '2066:7:0' }, { byPath: timeless })).toEqual(reused)
    // Der Ordner mit der neuen Nummer ist schon als andere Arbeitskopie bekannt.
    expect(decideBinding(now, { byPath: before, byFolder: { ...before, checkoutId: 'c-2' } })).toEqual(reused)
  })
  it('verlangt bei unlesbarem Git-Ordner eine manuelle Entscheidung', () => {
    expect(decideBinding({ kind: 'unreadable' }, { byAnchor: project })).toEqual({
      kind: 'unclear',
      cause: 'unreadable'
    })
  })
})
