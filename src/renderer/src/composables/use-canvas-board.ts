import type { EdgeMouseEvent, NodeMouseEvent, VueFlowInstance } from '@xyflow/vue'
import { computed, nextTick, ref, shallowRef, useTemplateRef, type ComputedRef, type Ref } from 'vue'
import { menuEntries } from '../../../shared/commands'
import type { Box } from '../../../shared/canvas/geometry'
import type { CanvasDoc, CanvasNode } from '../../../shared/canvas/model'
import { whiteboardMenuCommands } from '../../../shared/whiteboards/menu-commands'
import { api } from '../app/api'
import { revealDelta, selectionRect, uncoveredWidth } from '../canvas/board-overlay'
import { FIT_MARGIN } from '../canvas/flow'
import { focusedCard } from '../canvas/interaction'
import { applyGeometry, cardName, inspectorSubject } from '../canvas/inspector'
import { toMenuItems, type MenuItem } from '../menus/menu-items'
import { useElementSize } from './use-element-size'
import { useMessages } from './use-i18n'
import { isTypingTarget } from '../util/typing-target'

type Selection = { nodes: string[]; edges: string[] }

interface BoardDeps {
  /** Ein Board der Bibliothek; die Dateivorschau hat weder Menü noch Inspektor noch Tasten der Fläche. */
  board: boolean
  doc: Readonly<Ref<CanvasDoc | undefined>>
  apply: (change: (doc: CanvasDoc) => CanvasDoc) => void
  editable: () => boolean
  flow: Pick<
    VueFlowInstance,
    | 'viewport'
    | 'setViewport'
    | 'zoomIn'
    | 'zoomOut'
    | 'fitView'
    | 'getNode'
    | 'getSelectedNodes'
    | 'addSelectedNodes'
    | 'addSelectedEdges'
    | 'removeSelectedNodes'
  >
  surface: () => HTMLElement | undefined
  selection: ComputedRef<Selection>
  clearSelection: () => void
  remove: () => void
}

/** Ein offenes Menü: wo, und ob es zur Auswahl oder zum Board gehört. */
interface OpenMenu {
  x: number
  y: number
  selection: boolean
}

/** Die Rechtecke der Auswahl im Dokument; eine Kante zählt mit ihren beiden Enden. */
function selectedBoxes(doc: CanvasDoc | undefined, selection: Selection): CanvasNode[] {
  if (!doc) return []
  const ids = new Set(selection.nodes)
  for (const edge of doc.edges) {
    if (!selection.edges.includes(edge.id)) continue
    ids.add(edge.fromNode)
    ids.add(edge.toNode)
  }
  return doc.nodes.filter((n) => ids.has(n.id))
}

/** Art und Inhalt einer Karte für Vorleser; nur auf einem Board lässt sie sich mit der Tastatur wählen. */
export function useCardLabel(board: boolean): ((node: CanvasNode) => string) | undefined {
  const t = useMessages()
  return board ? (node) => cardName(node, t.value) : undefined
}

/**
 * Was ein Whiteboard über der Fläche zeigt (whiteboard-canvas/07, Spec Entscheidungen 7, 18 und 40):
 * die Schnellaktionen an der Auswahl, das Kontextmenü und den Inspektor rechts. Nur „Details öffnen“
 * im Menü öffnet ihn; Klicken und Verbinden lassen ihn zu. Beim Öffnen bleibt die gewählte Karte sichtbar.
 */
export function useCanvasBoard(deps: BoardDeps) {
  const t = useMessages()
  const area = useElementSize(deps.surface)
  const fitted = useTemplateRef<{ fitAll(): void }>('area')
  /** Der offene Inspektor; schmal liegt er über der Fläche. */
  const inspector = useTemplateRef<{ $el: Element }>('inspector')
  const inspectorOpen = ref(false)
  const menu = shallowRef<OpenMenu>()

  const subject = computed(() => (deps.doc.value ? inspectorSubject(deps.doc.value, deps.selection.value) : undefined))
  /** Was der offene Inspektor zeigt; ohne bleibt er zu. */
  const inspected = computed(() => (deps.board && inspectorOpen.value ? subject.value : undefined))
  /** Der Name der Fläche als Halt der Tastatur. */
  const label = computed(() => (deps.board ? t.value.whiteboardEditor.surface : undefined))
  /** Das Rechteck der Auswahl auf der Fläche; folgt Verschieben und Zoom. */
  const target = computed(() =>
    selectionRect(selectedBoxes(deps.doc.value, deps.selection.value), deps.flow.viewport.value)
  )

  /** Rückt den Ausschnitt, bis die gewählte Karte ganz zu sehen ist, auch neben einem Inspektor über der Fläche. */
  function reveal(): void {
    const rect = target.value
    const surface = deps.surface()
    if (!rect || !surface) return
    const width = uncoveredWidth(surface.getBoundingClientRect(), inspector.value?.$el.getBoundingClientRect())
    const { dx, dy } = revealDelta(rect, { width, height: surface.clientHeight }, FIT_MARGIN)
    if (dx === 0 && dy === 0) return
    const { x, y, zoom } = deps.flow.viewport.value
    void deps.flow.setViewport({ x: x + dx, y: y + dy, zoom })
  }

  async function openInspector(): Promise<void> {
    inspectorOpen.value = true
    // Die Fläche ist jetzt schmaler; erst danach steht fest, ob die Karte noch zu sehen ist.
    await nextTick()
    reveal()
  }

  function closeInspector(): void {
    inspectorOpen.value = false
  }

  const menuItems = computed<MenuItem[]>(() => {
    const open = menu.value
    if (!open) return []
    const state = { selection: open.selection, editable: deps.editable() }
    return toMenuItems(menuEntries(whiteboardMenuCommands, t.value, state, api.host.id), {
      'whiteboard-details': () => void openInspector(),
      'whiteboard-remove': deps.remove
    })
  })

  function openMenu(x: number, y: number, selection: boolean): void {
    menu.value = { x, y, selection }
  }

  function closeMenu(): void {
    menu.value = undefined
  }

  /** Rechtsklick auf eine Karte: Sie wird gewählt, falls sie es nicht schon ist, dann das Menü. */
  function onNodeMenu({ event, node }: NodeMouseEvent): void {
    // Beim Schreiben im Textfeld bleibt das Textmenü des Systems.
    if (!(event instanceof MouseEvent) || isTypingTarget(event.target as HTMLElement | null)) return
    event.preventDefault()
    if (!deps.selection.value.nodes.includes(node.id)) {
      deps.clearSelection()
      deps.flow.addSelectedNodes([node])
    }
    openMenu(event.clientX, event.clientY, true)
  }

  function onEdgeMenu({ event, edge }: EdgeMouseEvent): void {
    if (!(event instanceof MouseEvent)) return
    event.preventDefault()
    if (!deps.selection.value.edges.includes(edge.id)) {
      deps.clearSelection()
      deps.flow.addSelectedEdges([edge])
    }
    openMenu(event.clientX, event.clientY, true)
  }

  function setGeometry(id: string, box: Box): void {
    deps.apply((d) => applyGeometry(d, id, box))
  }

  /** Wählt ein Element aus einer Liste des Inspektors und holt es in den Ausschnitt. */
  async function jump(id: string): Promise<void> {
    const node = deps.flow.getNode(id)
    if (!node) return
    deps.clearSelection()
    deps.flow.addSelectedNodes([node])
    await nextTick()
    reveal()
  }

  /** Verschiebt den Ausschnitt; der Inhalt wandert um `dx`, `dy` Bildschirmpunkte. */
  function pan(dx: number, dy: number): void {
    const { x, y, zoom } = deps.flow.viewport.value
    void deps.flow.setViewport({ x: x + dx, y: y + dy, zoom })
  }

  /** Wählt die Karte mit Fokus allein oder löst sie, wenn sie schon gewählt ist. */
  function toggle(id: string): void {
    if (!deps.selection.value.nodes.includes(id)) return void jump(id)
    deps.flow.removeSelectedNodes(deps.flow.getSelectedNodes.value.filter((node) => node.id === id))
  }

  /** Löscht die Auswahl; mit ihr verschwände der Fokus einer Karte, darum geht er auf die Fläche. */
  function removeByKey(): void {
    const onCard = focusedCard(document.activeElement) !== undefined
    deps.remove()
    if (onCard) deps.surface()?.querySelector<HTMLElement>('.vue-flow')?.focus({ preventScroll: true })
  }

  /** Zoom, Einpassen, Verschieben und Wahl mit der Tastatur; das Einpassen kennt nur die Fläche (`CanvasSurface.vue`). */
  const keys = {
    zoomIn: () => void deps.flow.zoomIn(),
    zoomOut: () => void deps.flow.zoomOut(),
    fit: () => fitted.value?.fitAll(),
    pan,
    toggle
  }

  function fitSelection(): void {
    const ids = selectedBoxes(deps.doc.value, deps.selection.value).map((n) => ({ id: n.id }))
    void deps.flow.fitView({ nodes: ids, padding: 0.2, maxZoom: 1.5 })
  }

  return {
    area,
    target,
    inspected,
    label,
    openInspector,
    closeInspector,
    menu,
    menuItems,
    openMenu,
    closeMenu,
    /** Das Kontextmenü an Karten und Verbindungen, als Ereignisse der Fläche. */
    menus: deps.board ? { nodeContextMenu: onNodeMenu, edgeContextMenu: onEdgeMenu } : {},
    setGeometry,
    jump,
    keys,
    removeByKey,
    fitSelection
  }
}
