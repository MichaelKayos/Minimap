/**
 * Zeichnen, Radieren und Verschieben von Strichen auf einem Whiteboard (whiteboard-canvas/03, Spec
 * Entscheidung 41). Im Zeichenmodus nimmt die Fläche den Zeiger vor Vue Flow (Erfassen am Element der
 * Fläche); das Rad zoomt weiter, die mittlere Taste verschiebt die Ansicht. Ein Strich, eine ganze
 * Radiergeste und ein Verschieben sind je ein Schritt im Verlauf und erst beim Loslassen im Dokument:
 * Escape, Abbruch durch das System oder verlorener Zeiger hinterlassen nichts. Außerhalb des
 * Zeichenmodus lassen die Striche alles durch. Mit der Tastatur wählt und bewegt `use-stroke-choice.ts`.
 */
import type { VueFlowInstance } from '@xyflow/vue'
import {
  computed,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
  type ShallowRef,
  type UnwrapNestedRefs
} from 'vue'
import { extensionWritable } from '../../../shared/canvas/minimap-extension'
import type { CanvasDoc } from '../../../shared/canvas/model'
import { addStroke, moveStrokes, removeStrokes, strokesOf, type PenTool } from '../../../shared/canvas/strokes'
import { drawnExtent, erasedBy, farEnough, type PenStyle } from '../canvas/ink'
import { keyBelongsHere } from '../canvas/interaction'
import { useCanvasPensStore, type InkTool } from '../stores/canvas-pens'
import { isTypingTarget } from '../util/typing-target'
import { useStrokeChoice } from './use-stroke-choice'

interface InkDeps {
  canvas: {
    doc: ShallowRef<CanvasDoc | undefined>
    apply: (change: (doc: CanvasDoc) => CanvasDoc) => void
    canEdit: ComputedRef<boolean>
  }
  controller: {
    flow: Pick<VueFlowInstance, 'viewport' | 'screenToFlowPosition'>
    surface: Ref<HTMLElement | undefined>
    clearSelection: () => void
  }
  bars: { addSticky: () => Promise<void> }
  /** Das Element der Ansicht: Tasten gelten nur, wenn der Fokus darin oder nirgends liegt. */
  root: Ref<HTMLElement | undefined>
  active: () => boolean
  /** Nur ein Board der Bibliothek hat Werkzeuge; sonst zeigt die Ansicht die Striche nur. */
  tools: boolean
}

/** Ein laufender Strich: Punkte in Canvas-Koordinaten und der Stil beim Ansetzen. */
export interface LiveStroke {
  tool: PenTool
  style: PenStyle
  points: number[]
}

/** Ein Strich, der gerade verschoben wird, und um wie viel (Canvas-Einheiten). */
export interface StrokeShift {
  id: string
  dx: number
  dy: number
}

/** In Bildschirmpunkten: so dicht nimmt der Stift Punkte auf, so fein tastet der Radierer, so viel Spielraum hat er. */
const MIN_STEP_PX = 1.5
const ERASE_STEP_PX = 2
const ERASE_SLACK_PX = 4

type Point = [number, number]

export function useCanvasInk({ canvas, controller, bars, root, active, tools }: InkDeps) {
  const pens = useCanvasPensStore()
  const drawing = ref(false)
  const paletteOpen = ref(false)
  const live = shallowRef<LiveStroke>()
  /** Was die laufende Radiergeste schon getroffen hat; erst beim Loslassen fort. */
  const erased: Ref<ReadonlySet<string>> = shallowRef(new Set())
  /** Der Strich, den die laufende Geste verschiebt, und um wie viel; erst beim Loslassen im Dokument. */
  const moving = shallowRef<StrokeShift>()
  let gesture: { pointer: number; start: Point; last: Point } | undefined

  const strokes = computed(() => (canvas.doc.value ? strokesOf(canvas.doc.value) : []))
  /** Ob gezeichnet werden darf: bearbeitbar und keine neuere Erweiterung im Board. */
  const writable = computed(() => canvas.canEdit.value && !!canvas.doc.value && extensionWritable(canvas.doc.value))
  const zoom = (): number => controller.flow.viewport.value.zoom || 1

  const choosing = computed(() => drawing.value && writable.value && pens.tool === 'move')
  const choice = useStrokeChoice({ strokes, choosing, apply: canvas.apply })

  /** Schaltet den Zeichenmodus mit einem Werkzeug ein; `false`, wenn nicht gezeichnet werden darf. */
  function start(tool?: InkTool): boolean {
    if (!tools || !writable.value) return false
    if (tool) pens.choose(tool)
    controller.clearSelection()
    drawing.value = true
    return true
  }

  function finish(): void {
    cancel()
    drawing.value = false
    paletteOpen.value = false
    choice.clear()
  }

  function cancel(): void {
    gesture = undefined
    live.value = undefined
    moving.value = undefined
    erased.value = new Set()
  }

  /** Der Knopf „Zeichnen“: schaltet den Modus mit der Palette ein, im Modus die Palette auf und zu. */
  function draw(): void {
    if (drawing.value) paletteOpen.value = !paletteOpen.value
    else if (start(pens.lastPen)) paletteOpen.value = true
  }

  function sticky(): void {
    finish()
    void bars.addSticky()
  }

  function togglePalette(): void {
    paletteOpen.value = !paletteOpen.value
  }

  function closePalette(): void {
    paletteOpen.value = false
  }

  watch(writable, (can) => {
    if (!can) finish()
  })

  function toFlow(event: PointerEvent): Point {
    const { x, y } = controller.flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
    return [x, y]
  }

  function hit(from: Point, to: Point, skip: ReadonlySet<string>): string[] {
    const scale = zoom()
    return erasedBy(strokes.value, from, to, { step: ERASE_STEP_PX / scale, slack: ERASE_SLACK_PX / scale, skip })
  }

  function erase(from: Point, to: Point): void {
    const found = hit(from, to, erased.value)
    if (found.length > 0) erased.value = new Set([...erased.value, ...found])
  }

  /** Beginnt die Geste des Werkzeugs: Strich, Radieren oder Verschieben des obersten getroffenen Strichs. */
  function begin(point: Point): void {
    choice.clear()
    const style = pens.style
    if (style && pens.tool !== 'eraser' && pens.tool !== 'move') {
      live.value = { tool: pens.tool, style: { ...style }, points: point }
    } else if (pens.tool === 'move') {
      const top = hit(point, point, new Set()).at(-1)
      moving.value = top === undefined ? undefined : { id: top, dx: 0, dy: 0 }
    } else erase(point, point)
  }

  /** Nur auf der Fläche selbst, nicht auf Leisten und Paletten darüber. */
  const onCanvas = (event: Event): boolean =>
    event.target instanceof Element && !!event.target.closest('.vue-flow') && !event.target.closest('.canvas-bars')

  function onPointerDown(event: PointerEvent): void {
    if (!drawing.value || event.button !== 0 || !onCanvas(event)) return
    event.preventDefault()
    event.stopPropagation()
    paletteOpen.value = false
    if (!writable.value) return
    const point = toFlow(event)
    gesture = { pointer: event.pointerId, start: point, last: point }
    controller.surface.value?.setPointerCapture?.(event.pointerId)
    begin(point)
  }

  function onPointerMove(event: PointerEvent): void {
    if (!gesture || event.pointerId !== gesture.pointer) return
    const point = toFlow(event)
    const current = live.value
    const shift = moving.value
    if (current) {
      if (farEnough(current.points, point, MIN_STEP_PX / zoom()))
        live.value = { ...current, points: [...current.points, ...point] }
    } else if (shift) {
      moving.value = { id: shift.id, dx: point[0] - gesture.start[0], dy: point[1] - gesture.start[1] }
    } else if (pens.tool === 'eraser') erase(gesture.last, point)
    gesture.last = point
  }

  function onPointerUp(event: PointerEvent): void {
    if (!gesture || event.pointerId !== gesture.pointer) return
    onPointerMove(event)
    const stroke = live.value
    const shift = moving.value
    const gone = [...erased.value]
    cancel()
    if (stroke) canvas.apply((d) => addStroke(d, { ...stroke.style, tool: stroke.tool, points: stroke.points }).doc)
    else if (shift && (shift.dx !== 0 || shift.dy !== 0))
      canvas.apply((d) => moveStrokes(d, [shift.id], shift.dx, shift.dy))
    else if (gone.length > 0) canvas.apply((d) => removeStrokes(d, gone))
  }

  function onPointerCancel(event: PointerEvent): void {
    if (gesture && event.pointerId === gesture.pointer) cancel()
  }

  /** Im Zeichenmodus legt Doppelklick keinen Text an, Klick wählt nichts; die mittlere Taste verschiebt weiter. */
  function swallow(event: MouseEvent): void {
    if (drawing.value && event.button === 0 && onCanvas(event)) event.stopPropagation()
  }

  const listeners: [string, (event: never) => void][] = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerCancel],
    ['lostpointercapture', onPointerCancel],
    ['mousedown', swallow],
    ['click', swallow],
    ['dblclick', swallow]
  ]
  watch(
    () => controller.surface.value,
    (element, _previous, onCleanup) => {
      if (!element) return
      for (const [type, listener] of listeners) element.addEventListener(type, listener as EventListener, true)
      onCleanup(() => {
        for (const [type, listener] of listeners) element.removeEventListener(type, listener as EventListener, true)
      })
    },
    { immediate: true, flush: 'post' }
  )

  // --- Tasten ---
  function ownsKey(event: KeyboardEvent): boolean {
    const element = root.value
    if (event.defaultPrevented || !tools || !active() || !element) return false
    if (isTypingTarget(event.target as HTMLElement | null)) return false
    return keyBelongsHere(event.target, document.body, element.parentElement ?? element)
  }

  /** Escape: erst die laufende Geste, dann die Palette, dann der gewählte Strich, dann der Zeichenmodus. */
  function escape(event: KeyboardEvent): boolean {
    if (gesture) cancel()
    else if (paletteOpen.value) paletteOpen.value = false
    else if (!choice.onKey(event)) {
      if (!drawing.value) return false
      finish()
    }
    return true
  }

  /** Buchstaben ohne Zusatztaste; `false`: Die Taste gehört jemand anderem. */
  const LETTERS: Record<string, () => boolean> = {
    p: () => start(pens.lastPen),
    e: () => start('eraser'),
    m: () => start('move'),
    n: () => {
      sticky()
      return true
    },
    v: () => {
      if (!drawing.value) return false
      finish()
      return true
    }
  }

  function handled(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') return escape(event)
    if (choice.onKey(event)) return true
    if (event.ctrlKey || event.metaKey || event.altKey || !writable.value) return false
    return LETTERS[event.key.toLowerCase()]?.() ?? false
  }

  /** Die Tasten der Werkzeuge; angemeldet vor denen der Canvas (`first` in `use-canvas-keys.ts`). */
  function onKeydown(event: KeyboardEvent): void {
    if (!ownsKey(event) || !handled(event)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  /** Der Ausschnitt als Transformation der Ebene, damit die Striche Verschieben und Zoom folgen. */
  const transform = computed(() => {
    const { x, y, zoom: scale } = controller.flow.viewport.value
    return `translate(${x} ${y}) scale(${scale})`
  })

  return {
    pens,
    drawing,
    paletteOpen,
    live,
    moving,
    erased,
    strokes,
    writable,
    transform,
    /** Karten und Striche zusammen, fürs erste Einpassen. */
    extent: () => drawnExtent(canvas.doc.value),
    choosing,
    chosen: choice.chosen,
    toggleChoice: choice.toggle,
    onKeydown,
    start,
    finish,
    draw,
    sticky,
    togglePalette,
    closePalette
  }
}

/** Was die Ansicht über `reactive` an ihre Ebene gibt. */
export type CanvasInk = UnwrapNestedRefs<ReturnType<typeof useCanvasInk>>
