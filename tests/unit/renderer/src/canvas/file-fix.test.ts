import { describe, expect, it } from 'vitest'
import type { CanvasDoc } from '../../../../../src/shared/canvas/model'
import { createPendingFileFixes } from '../../../../../src/renderer/src/canvas/file-fix'

const doc = (file: string | undefined): CanvasDoc => ({
  nodes: [{ id: 'f', type: 'file', x: 0, y: 0, width: 1, height: 1, ...(file === undefined ? {} : { file }) }],
  edges: []
})

describe('createPendingFileFixes', () => {
  it('wartet, solange das Ziel nicht gemeldet ist', () => {
    const fixes = createPendingFileFixes()
    fixes.add('f', 'Notizen/a.md', 'file:1')
    expect(fixes.settle(doc('Notizen/a.md'), () => undefined)).toEqual([])
    // Noch immer vorgemerkt:
    expect(fixes.settle(doc('Notizen/a.md'), () => 'vault/Notizen/x.md')).toEqual([])
  })
  it('berichtigt den Pfad ab dem Vault und vergisst den Knoten danach', () => {
    const fixes = createPendingFileFixes()
    fixes.add('f', 'proj/vault/Notizen/a.md', 'file:1')
    const resolved = (path: string): string | undefined =>
      path === 'proj/vault/Notizen/a.md' ? 'proj/vault/Notizen/a.md' : undefined
    // Der Vault ist hier `` (Pfad und Ziel gleich): nichts zu berichtigen.
    expect(fixes.settle(doc('proj/vault/Notizen/a.md'), resolved)).toEqual([])
    expect(fixes.settle(doc('proj/vault/Notizen/a.md'), () => 'x')).toEqual([])
  })
  it('liefert den berichtigten Wert, wenn das Ziel unter einem Vault liegt', () => {
    const fixes = createPendingFileFixes()
    // Der Knoten steht zunächst wie gewählt (ab der Umgebung); aufgelöst liegt das Ziel unter dem Vault `v`.
    fixes.add('f', 'v/Notizen/a.md', 'file:7')
    expect(fixes.settle(doc('v/Notizen/a.md'), () => 'v/v/Notizen/a.md')).toEqual([
      { id: 'f', file: 'Notizen/a.md', undoGroup: 'file:7' }
    ])
    expect(fixes.settle(doc('Notizen/a.md'), () => 'v/Notizen/a.md')).toEqual([])
  })
  it('hängt `..` an, wenn die Datei außerhalb des Vaults liegt', () => {
    const fixes = createPendingFileFixes()
    fixes.add('f', 'u/andere/b.md', 'file:2')
    expect(fixes.settle(doc('u/andere/b.md'), () => 'u/vault/u/andere/b.md')).toEqual([
      { id: 'f', file: '../../u/andere/b.md', undoGroup: 'file:2' }
    ])
  })
  it('vergisst Knoten, die es nicht mehr gibt oder keine Datei mehr sind', () => {
    const fixes = createPendingFileFixes()
    fixes.add('f', 'a.md', 'g')
    expect(fixes.settle(undefined, () => 'v/a.md')).toEqual([])
    fixes.add('f', 'a.md', 'g')
    expect(fixes.settle(doc(undefined), () => 'v/a.md')).toEqual([])
    expect(fixes.settle(doc('a.md'), () => 'v/a.md')).toEqual([])
  })
})
