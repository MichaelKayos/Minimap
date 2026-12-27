import { describe, expect, it, vi } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useDiagramExport, type DiagramServices } from '@src/renderer/src/composables/use-diagram-export'
import type { DrawingPart } from '@src/shared/diagram-file'

type Reply = Awaited<ReturnType<DiagramServices['exportDiagram']>>

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const parts: DrawingPart[] = [{ tag: 'svg', attributes: {} }]

function setup(overrides: Partial<DiagramServices> = {}) {
  let path: string | undefined = 'docs/plan.md'
  const services = {
    png: vi.fn(async (): Promise<Uint8Array | undefined> => new Uint8Array([1, 2])),
    parts: vi.fn(() => parts),
    exportDiagram: vi.fn(async (request: { path: string; name: string }) => ({ path: request.name + '.out' }) as Reply),
    writeText: vi.fn(async () => ({ ok: true })),
    disposed: vi.fn(() => false),
    ...overrides
  }
  const tools = useDiagramExport(() => path, services as DiagramServices)
  return { tools, services, move: (next: string | undefined) => (path = next) }
}

const labels = () => m().diagrams

describe('useDiagramExport: Diagramm kopieren und speichern (infrastructure/24)', () => {
  it('speichert als SVG mit den Teilen des Diagramms und schließt die Frage', async () => {
    const { tools, services } = setup()
    tools.ask('svg')
    tools.name.value = '  Ablauf '
    await tools.save()
    expect(services.exportDiagram).toHaveBeenCalledWith({ path: 'docs/plan.md', name: 'Ablauf', format: 'svg', parts })
    expect(services.png).not.toHaveBeenCalled()
    expect(tools.feedback.value).toBe(labels().saved('Ablauf.out'))
    expect(tools.format.value).toBeUndefined()
    expect(tools.busy.value).toBe(false)
  })

  it('speichert als PNG mit den gezeichneten Daten', async () => {
    const { tools, services } = setup()
    tools.ask('png')
    await tools.save()
    expect(services.exportDiagram).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'png', data: new Uint8Array([1, 2]) })
    )
  })

  it('meldet „fehlgeschlagen“, wenn sich kein PNG zeichnen ließ, und lässt die Frage offen', async () => {
    const { tools, services } = setup({ png: async () => undefined })
    tools.ask('png')
    await tools.save()
    expect(services.exportDiagram).not.toHaveBeenCalled()
    expect(tools.problem.value).toBe(labels().failed)
    expect(tools.format.value).toBe('png')
  })

  it('übersetzt einen Dateifehler in den Text des Katalogs', async () => {
    const { tools } = setup({ exportDiagram: async () => ({ reason: 'exists' }) as Reply })
    tools.ask('svg')
    await tools.save()
    expect(tools.problem.value).toBe(m().failures.file.exists)
    expect(tools.busy.value).toBe(false)
  })

  it('meldet „fehlgeschlagen“, wenn das Zeichnen wirft, und gibt den Riegel frei', async () => {
    const { tools } = setup({ png: async () => Promise.reject(new Error('canvas')) })
    tools.ask('png')
    await tools.save()
    expect(tools.problem.value).toBe(labels().failed)
    expect(tools.busy.value).toBe(false)
  })

  it('speichert nicht, wenn die Datei während des Zeichnens wechselt', async () => {
    const drawn = deferred<Uint8Array | undefined>()
    const { tools, services, move } = setup({ png: () => drawn.promise })
    tools.ask('png')
    const saving = tools.save()
    expect(tools.busy.value).toBe(true)
    move('docs/anders.md')
    drawn.resolve(new Uint8Array([1]))
    await saving
    expect(services.exportDiagram).not.toHaveBeenCalled()
    expect(tools.busy.value).toBe(false)
  })

  it('speichert ohne Pfad oder ohne gewähltes Format nicht', async () => {
    const { tools, services, move } = setup()
    await tools.save()
    tools.ask('svg')
    move(undefined)
    await tools.save()
    expect(services.exportDiagram).not.toHaveBeenCalled()
  })

  it('meldet das Kopieren des Quelltexts als gelungen oder fehlgeschlagen', async () => {
    const { tools, services } = setup()
    await tools.copy()
    expect(tools.feedback.value).toBe(labels().copied)
    vi.mocked(services.writeText).mockResolvedValueOnce(undefined)
    await tools.copy()
    expect(tools.feedback.value).toBe(labels().failed)
  })
})
