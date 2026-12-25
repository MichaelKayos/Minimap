import { computed, onBeforeUnmount, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import type { Node as FlowNode } from '@xyflow/vue'
import type { CanvasDoc } from '../../../shared/canvas/model'
import { MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../shared/contract/canvas'
import { viewRect, visiblePaths, type CanvasNodeData } from '../canvas/flow'
import { imageOf } from '../canvas/images'
import { markdownSources } from '../canvas/sources'
import { createWatchReporter } from '../canvas/watch-files'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { useCanvasProjectFiles } from './use-canvas-project-files'
import { currentLanguage } from './use-i18n'

/** So lange wartet die Meldung der sichtbaren Dateien nach einer Änderung von Ausschnitt oder Dokument. */
const WATCH_THROTTLE_MS = 200

interface CanvasContentDeps {
  /** Ein persönliches Board: Seine Bezüge können aus einem anderen Projekt stammen. */
  personal: boolean
  /** Meldet dem Hauptprozess die Dateiknoten im Ausschnitt: für ein Feld `canvas.watchFiles`, für ein Board `whiteboards.watchFiles`. */
  watchFiles: (files: string[]) => void
  doc: ShallowRef<CanvasDoc | undefined>
  /** Die Knoten, wie Vue Flow sie bekommt, auch die außerhalb des Ausschnitts. */
  nodes: ComputedRef<FlowNode<CanvasNodeData>[]>
  /** Ausschnitt und Größe der Fläche, aus denen `viewRect` den sichtbaren Teil rechnet. */
  view: () => Parameters<typeof viewRect>
}

/**
 * Was die Knoten einer Canvas über das Dokument hinaus zeigen: Dateien und
 * Bilder der Dateiknoten (der Hauptprozess beobachtet nur die im Ausschnitt)
 * und das dargestellte Markdown von Textknoten und Markdown-Dateien.
 */
export function useCanvasContent({ watchFiles, personal, doc, nodes, view }: CanvasContentDeps) {
  // --- Dateiknoten ---
  const files = shallowRef<Record<string, CanvasFilePreview>>({})
  const image = (path: string) => imageOf(files.value, path)
  const projectFiles = useCanvasProjectFiles(files, personal)

  /** Die Pfade der Dateiknoten und Gruppenhintergründe im Ausschnitt samt Rand, wie sie im Knoten stehen. */
  function watchedPaths(): string[] {
    return visiblePaths(nodes.value, viewRect(...view()), MAX_CANVAS_FILES)
  }
  const watchReporter = createWatchReporter((watched) => {
    // Der Hauptprozess widerruft die Bilder der weggefallenen Knoten.
    const visible = new Set(watched)
    files.value = Object.fromEntries(Object.entries(files.value).filter(([file]) => visible.has(file)))
    watchFiles(watched)
  })
  function sendWatched(force = false): void {
    watchReporter.report(watchedPaths(), force)
  }
  let watchTimer: ReturnType<typeof setTimeout> | undefined
  // Nach jedem `show` neu (der Hauptprozess beendet damit die alte Beobachtung), sonst nur bei anderer Menge, gedrosselt.
  watch([nodes, () => viewRect(...view())], () => {
    if (watchTimer !== undefined) return
    watchTimer = setTimeout(() => {
      watchTimer = undefined
      sendWatched()
    }, WATCH_THROTTLE_MS)
  })

  // --- Markdown ---
  const htmls = shallowRef<Record<string, string | undefined>>({})
  const jobKeys = new WeakMap<RenderJob, string[]>()
  const renderer = createRenderer((job, result) => {
    const keys = jobKeys.get(job)
    if (!keys) return
    // Ohne Ergebnis zeigt der Knoten den reinen Text.
    htmls.value = Object.fromEntries(keys.map((key, index) => [key, result.htmls?.[index]]))
  })
  /** Textknoten (`n:<id>`) und Markdown-Dateien (`f:<pfad>`) mit ihrem Quelltext; Verstecktes bleibt außen vor. */
  const sources = computed<[string, string][]>(() =>
    markdownSources(doc.value, new Set(nodes.value.filter((n) => n.hidden).map((n) => n.id)), files.value)
  )
  watch(
    () => `${currentLanguage()}|${JSON.stringify(sources.value)}`,
    () => {
      const keys = sources.value.map(([key]) => key)
      if (keys.length === 0) {
        htmls.value = {}
        return
      }
      const job: RenderJob = {
        kind: 'markdowns',
        profile: 'canvas',
        texts: sources.value.map(([, text]) => text),
        uiLanguage: currentLanguage()
      }
      jobKeys.set(job, keys)
      renderer.render(job)
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    if (watchTimer !== undefined) clearTimeout(watchTimer)
    renderer.close()
  })

  /** Was die Knoten über `canvasContextKey` nachschlagen: Markdown, Dateien und Bilder. */
  const lookup = {
    html: (key: string) => htmls.value[key],
    file: (path: string) => files.value[path]?.preview,
    resolved: (path: string) => files.value[path]?.path,
    projectFiles: () => projectFiles.value,
    image
  }

  return { files, lookup, sendWatched }
}
