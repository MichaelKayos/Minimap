import { computed, ref } from 'vue'
import type { DrawingPart } from '../../../shared/diagram-file'
import { exportProblem } from '../preview/diagram-picture'
import type { useEditingStore } from '../stores/editing'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

type ExportDiagram = ReturnType<typeof useEditingStore>['exportDiagram']

/** Was der Export vom Diagramm und vom Hauptprozess braucht; die Komponente reicht DOM und Store herein. */
export interface DiagramServices {
  /** Das Diagramm als PNG; `undefined`, wenn es sich nicht zeichnen ließ. */
  png: () => Promise<Uint8Array | undefined>
  parts: () => DrawingPart[]
  exportDiagram: ExportDiagram
  /** Der Quelltext in die Zwischenablage; `undefined` für einen Fehler. */
  writeText: () => Promise<{ ok: boolean } | undefined>
  disposed: () => boolean
}

/**
 * Werkzeuge eines Diagramms in der Vorschau (infrastructure/24): Quelltext kopieren und als SVG oder
 * PNG neben der Datei `path` speichern. „Speichern“ fragt erst Format und Namen (`ask`), dann
 * schreibt `save`; wechselt die Datei während des Zeichnens, bleibt es dabei. Vergrößern teilt
 * sich den Riegel (`run`) mit dem Speichern.
 */
export function useDiagramExport(path: () => string | undefined, services: DiagramServices) {
  const messages = useMessages()
  const labels = computed(() => messages.value.diagrams)
  const { busy, run } = createBusy()
  const feedback = ref('')
  const format = ref<'svg' | 'png'>()
  const name = ref(labels.value.defaultName)
  const problem = ref('')

  async function copy(): Promise<void> {
    const result = await services.writeText()
    feedback.value = result?.ok ? labels.value.copied : labels.value.failed
  }

  function ask(kind: 'svg' | 'png'): void {
    format.value = kind
    problem.value = ''
    feedback.value = ''
  }

  async function write(base: { path: string; name: string }): Promise<void> {
    const data = format.value === 'png' ? await services.png() : undefined
    if (services.disposed() || path() !== base.path) return
    const result =
      format.value === 'svg'
        ? await services.exportDiagram({ ...base, format: 'svg', parts: services.parts() })
        : data
          ? await services.exportDiagram({ ...base, format: 'png', data })
          : { reason: 'invalid' as const }
    if ('reason' in result) {
      problem.value = exportProblem(result.reason)
      return
    }
    feedback.value = labels.value.saved(result.path)
    format.value = undefined
  }

  async function save(): Promise<void> {
    const current = path()
    if (!current || busy.value || !format.value) return
    const base = { path: current, name: name.value.trim() }
    await run(() => write(base).catch(() => void (problem.value = labels.value.failed)))
  }

  return { busy, run, feedback, format, name, problem, copy, ask, save }
}
