import { describe, expect, it, vi, type Mock } from 'vitest'
import { createDocumentRegistry, documentKey } from '@src/renderer/src/canvas/document-registry'

function setup() {
  const made: { key: string; dispose: Mock<() => void> }[] = []
  const registry = createDocumentRegistry<{ key: string; dispose: Mock<() => void> }>()
  const acquire = (key: string) =>
    registry.acquire(key, () => {
      const document = { key, dispose: vi.fn<() => void>() }
      made.push(document)
      return document
    })
  return { registry: { acquire, peek: registry.peek }, made }
}

describe('documentKey: dieselbe Datei, derselbe Schlüssel (whiteboard-canvas/01)', () => {
  it('trennt die Bereiche und die Umgebungen', () => {
    const project = documentKey({ scope: 'project', path: 'plan.canvas' }, '/env')
    expect(documentKey({ scope: 'project', path: 'plan.canvas' }, '/env')).toBe(project)
    expect(documentKey({ scope: 'personal', path: 'plan.canvas' }, '/env')).not.toBe(project)
    expect(documentKey({ scope: 'project', path: 'plan.canvas' }, '/andere')).not.toBe(project)
  })

  it('nimmt im persönlichen Bereich keine Umgebung', () => {
    expect(documentKey({ scope: 'personal', path: 'a.canvas' }, '/env')).toBe(
      documentKey({ scope: 'personal', path: 'a.canvas' }, '/andere')
    )
  })

  it('gleicht Schrägstriche und `./` an', () => {
    expect(documentKey({ scope: 'project', path: './docs\\plan.canvas' }, '/env')).toBe(
      documentKey({ scope: 'project', path: 'docs/plan.canvas' }, '/env')
    )
  })
})

describe('createDocumentRegistry: ein Dokument je Datei für Explorer und Bibliothek', () => {
  it('gibt für denselben Schlüssel dasselbe Dokument', () => {
    const { registry, made } = setup()
    const explorer = registry.acquire('k')
    const library = registry.acquire('k')
    expect(library.document).toBe(explorer.document)
    expect(made).toHaveLength(1)
    expect(registry.acquire('anders').document).not.toBe(explorer.document)
  })

  it('räumt erst ab, wenn die letzte Ansicht geht', () => {
    const { registry, made } = setup()
    const explorer = registry.acquire('k')
    const library = registry.acquire('k')
    explorer.release({ unsaved: false })
    expect(made[0]!.dispose).not.toHaveBeenCalled()
    library.release({ unsaved: false })
    expect(made[0]!.dispose).toHaveBeenCalledTimes(1)
    expect(registry.acquire('k').document).not.toBe(made[0])
  })

  it('behält einen nicht geschriebenen Stand für die nächste Ansicht', () => {
    const { registry, made } = setup()
    registry.acquire('k').release({ unsaved: true })
    expect(made[0]!.dispose).not.toHaveBeenCalled()
    const next = registry.acquire('k')
    expect(next.document).toBe(made[0])
    next.release({ unsaved: false })
    expect(made[0]!.dispose).toHaveBeenCalledTimes(1)
  })

  it('verwirft nur, wenn keine andere Ansicht das Dokument noch hält', () => {
    const { registry, made } = setup()
    const explorer = registry.acquire('k')
    const library = registry.acquire('k')
    explorer.release({ unsaved: false, discard: true })
    expect(made[0]!.dispose).not.toHaveBeenCalled()
    library.release({ unsaved: true, discard: true })
    expect(made[0]!.dispose).toHaveBeenCalledTimes(1)
  })

  it('zählt ein doppeltes Freigeben nur einmal', () => {
    const { registry, made } = setup()
    const explorer = registry.acquire('k')
    registry.acquire('k')
    explorer.release({ unsaved: false })
    explorer.release({ unsaved: false })
    expect(made[0]!.dispose).not.toHaveBeenCalled()
  })

  it('übergibt eine Ansicht, die kommt, während die alte noch schreibt', () => {
    const { registry, made } = setup()
    const old = registry.acquire('k')
    const next = registry.acquire('k')
    old.release({ unsaved: false })
    expect(next.document).toBe(made[0])
    expect(made[0]!.dispose).not.toHaveBeenCalled()
  })
})

describe('peek: ein offener Entwurf vor dem Übertragen (whiteboards/07)', () => {
  it('findet ein gehaltenes und ein ungeschriebenes Dokument ohne Ansicht, baut aber keines', () => {
    const { registry, made } = setup()
    expect(registry.peek('k')).toBeUndefined()
    expect(made).toEqual([])

    const held = registry.acquire('k')
    expect(registry.peek('k')).toBe(made[0])
    held.release({ unsaved: true })
    expect(registry.peek('k')).toBe(made[0])

    registry.acquire('k').release({ unsaved: false })
    expect(registry.peek('k')).toBeUndefined()
  })
})
