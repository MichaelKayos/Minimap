/**
 * Die Zeichenwerkzeuge der Whiteboards (whiteboard-canvas/03, Spec Entscheidung 41): welches gilt
 * und was Stift, Pinsel und Textmarker je für sich eingestellt haben. Gilt für alle Boards des
 * Fensters bis zum Neuladen; ins Dokument kommt der Stil erst mit dem gezeichneten Strich.
 */
import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import type { PenTool } from '../../../shared/canvas/strokes'
import { STROKE_OPACITY, STROKE_WIDTH } from '../../../shared/whiteboard/stroke'
import { PEN_PRESETS, type PenStyle } from '../canvas/ink'

/** Ein Zeichenwerkzeug, der Radierer oder das Verschieben ganzer Striche. */
export type InkTool = PenTool | 'eraser' | 'move'

const isPen = (tool: InkTool): tool is PenTool => tool !== 'eraser' && tool !== 'move'

const clamp = (value: number, range: { min: number; max: number }): number =>
  Math.min(range.max, Math.max(range.min, Math.round(value)))

export const useCanvasPensStore = defineStore('canvas-pens', () => {
  const tool = ref<InkTool>('pen')
  /** Das zuletzt gewählte Zeichenwerkzeug, zu dem Radierer und Verschieben zurückkehren. */
  const lastPen = ref<PenTool>('pen')
  const styles = reactive<Record<PenTool, PenStyle>>({
    pen: { ...PEN_PRESETS.pen },
    brush: { ...PEN_PRESETS.brush },
    marker: { ...PEN_PRESETS.marker }
  })
  /** Der Stil des gewählten Zeichenwerkzeugs; beim Radierer und beim Verschieben keiner. */
  const style = computed<PenStyle | undefined>(() => (isPen(tool.value) ? styles[tool.value] : undefined))

  function choose(next: InkTool): void {
    tool.value = next
    if (isPen(next)) lastPen.value = next
  }

  /** Wechselt zwischen Radierer oder Verschieben und dem letzten Zeichenwerkzeug. */
  function toggle(other: 'eraser' | 'move'): void {
    choose(tool.value === other ? lastPen.value : other)
  }

  /** Ändert den Stil des gewählten Werkzeugs; Dicke und Deckkraft bleiben in ihren Grenzen. */
  function change(patch: Partial<PenStyle>): void {
    if (!isPen(tool.value)) return
    const current = styles[tool.value]
    Object.assign(current, patch)
    current.width = clamp(current.width, STROKE_WIDTH)
    current.opacity = clamp(current.opacity, STROKE_OPACITY)
  }

  function reset(): void {
    if (isPen(tool.value)) styles[tool.value] = { ...PEN_PRESETS[tool.value] }
  }

  return { tool, lastPen, styles, style, choose, toggle, change, reset }
})
