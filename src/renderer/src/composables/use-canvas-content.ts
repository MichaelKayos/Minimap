import { computed, onBeforeUnmount, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import type { Node as FlowNode } from '@xyflow/vue'
import type { CanvasDoc } from '../../../shared/canvas/model'
import { MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../shared/contract/canvas'
import type { PaneId } from '../../../shared/pane'
import { api } from '../app/api'
import { viewRect, visiblePaths, type CanvasNodeData } from '../canvas/flow'
import { createImageUrls } from '../canvas/images'
import { markdownSources } from '../canvas/sources'
import { createWatchReporter } from '../canvas/watch-files'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { currentLanguage } from './use-i18n'

/** So lange wartet die Meldung der sichtbaren Dateien nach einer Änderung von Ausschnitt oder Dokument. */
const WATCH_THROTTLE_MS = 200

interface CanvasContentDeps {
  pane: PaneId
  path: string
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
export function useCanvasContent({ pane, path, doc, nodes, view }: CanvasContentDeps) {
  // --- Dateiknoten ---
  const files = shallowRef<Record<string, CanvasFilePreview>>({})
  const images = shallowRef<Record<string, string>>({})
  const imageUrls = createImageUrls(
    (blob) => URL.createObjectURL(blob),
    (url) => URL.revokeObjectURL(url)
  )

  watch(files, (current) => {
    const urls = imageUrls.sync(current)
    if (urls) images.value = urls
  })

  /** Die Pfade der Dateiknoten und Gruppenhintergründe im Ausschnitt samt Rand, wie sie im Knoten stehen. */
  function watchedPaths(): string[] {
    return visiblePaths(nodes.value, viewRect(...view()), MAX_CANVAS_FILES)
  }
  const watchReporter = createWatchReporter((watched) =>
    api.canvas.watchFiles({ slot: pane, canvasPath: path, files: watched })
  )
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
    imageUrls.clear()
  })

  return { files, images, htmls, sendWatched }
}
