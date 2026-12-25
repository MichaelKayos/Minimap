import { computed, nextTick, ref, watch, type ComputedRef, type ShallowRef } from 'vue'
import type { VueFlowInstance } from '@xyflow/vue'
import {
  addNode,
  flipEdge,
  setEdgeFields,
  setEdgeStyle,
  setNodeFields,
  setNodeStyle,
  type Patch
} from '../../../shared/canvas/edit'
import type { CanvasEdge, CanvasNode } from '../../../shared/canvas/model'
import { STICKY_KIND, withItemEntry } from '../../../shared/canvas/minimap-extension'
import { hasEditableText, ticketExtension } from '../../../shared/canvas/source-ref'
import type { CanvasFilePreview } from '../../../shared/contract/canvas'
import { createPendingFileFixes } from '../canvas/file-fix'
import {
  FILE_NODE_SIZE,
  GROUP_NODE_SIZE,
  LINK_NODE_SIZE,
  STICKY_COLOR,
  STICKY_NODE_SIZE,
  TEXT_NODE_SIZE,
  centeredBox,
  deleteSelection,
  doubleClickAddsText,
  fileValueFor,
  moveSelection,
  vaultFrom
} from '../canvas/interaction'
import { useWorkflowStateStore } from '../stores/workflow-state'
import type { createCanvasDocument } from './use-canvas-document'
import type { TextEdit } from './use-text-edit'

interface CanvasEditingDeps {
  canvas: ReturnType<typeof createCanvasDocument>
  flow: Pick<VueFlowInstance, 'getNode' | 'addSelectedNodes' | 'screenToFlowPosition'>
  selected: ComputedRef<{ nodes: string[]; edges: string[] }>
  clearSelection: () => void
  /** Die Fläche, in deren Mitte neue Knoten entstehen. */
  surface: () => HTMLElement | undefined
  files: ShallowRef<Record<string, CanvasFilePreview>>
  edit: TextEdit
}

/**
 * Die Auswahl einer Canvas und was Leisten und Doppelklick an ihr ändern:
 * Felder und Stil der gewählten Knoten und Kanten, Löschen und neue Knoten
 * (Text, Gruppe, Link, Datei aus der Dateisuche; ein Ticket daraus als Ticketkarte, whiteboard-canvas/04).
 */
export function useCanvasEditing({ canvas, flow, selected, clearSelection, surface, files, edit }: CanvasEditingDeps) {
  const backlog = useWorkflowStateStore()
  const selectedNodes = computed<CanvasNode[]>(() => {
    const ids = new Set(selected.value.nodes)
    return (canvas.doc.value?.nodes ?? []).filter((n) => ids.has(n.id))
  })
  const selectedEdges = computed<CanvasEdge[]>(() => {
    const ids = new Set(selected.value.edges)
    return (canvas.doc.value?.edges ?? []).filter((e) => ids.has(e.id))
  })
  const selection = computed(() => ({
    nodes: selectedNodes.value.map((n) => n.id),
    edges: selectedEdges.value.map((e) => e.id)
  }))
  const hasSelection = computed(() => selection.value.nodes.length + selection.value.edges.length > 0)

  function remove(): void {
    const chosen = selection.value
    canvas.apply((d) => deleteSelection(d, chosen))
  }

  /**
   * Legt einen Knoten an und wählt ihn; die Mitte der Fläche oder die Mausposition bestimmt, wo. Mit `undoGroup`
   * gehört ein späterer Schritt derselben Gruppe (etwa der berichtigte Pfad eines Dateiknotens) zum Anlegen.
   */
  async function insert(node: Omit<CanvasNode, 'id'>, opts?: { undoGroup?: string }): Promise<string | undefined> {
    let created: string | undefined
    canvas.apply((d) => {
      const added = addNode(d, node)
      created = added.id
      return added.doc
    }, opts)
    if (created === undefined) return undefined
    await nextTick()
    const added = flow.getNode(created)
    if (added) {
      clearSelection()
      flow.addSelectedNodes([added])
    }
    return created
  }

  function centerOfSurface(): { x: number; y: number } {
    const rect = surface()?.getBoundingClientRect()
    return flow.screenToFlowPosition({
      x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2,
      y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2
    })
  }

  async function addText(at?: { x: number; y: number }): Promise<void> {
    const box = at
      ? { x: Math.round(at.x), y: Math.round(at.y), ...TEXT_NODE_SIZE }
      : centeredBox(TEXT_NODE_SIZE, centerOfSurface())
    const id = await insert({ type: 'text', text: '', ...box })
    if (id !== undefined) edit.begin(id)
  }

  /**
   * Eine Haftnotiz (whiteboard-canvas/03): ein gelber Textknoten mit `minimap.kind`, ohne die App eine
   * farbige Textkarte. Sie entsteht in der Mitte der Fläche und wird gleich bearbeitet.
   */
  async function addSticky(): Promise<void> {
    const box = centeredBox(STICKY_NODE_SIZE, centerOfSurface())
    const id = await insert(withItemEntry({ type: 'text', text: '', ...box, color: STICKY_COLOR }, 'kind', STICKY_KIND))
    if (id !== undefined) edit.begin(id)
  }

  function addGroup(): void {
    void insert({ type: 'group', ...centeredBox(GROUP_NODE_SIZE, centerOfSurface()) })
  }

  function addLink(url: string): void {
    void insert({ type: 'link', url, ...centeredBox(LINK_NODE_SIZE, centerOfSurface()) })
  }

  // Dateiknoten: Die Auswahl kommt aus der vorhandenen Dateisuche.
  const searching = ref(false)
  /**
   * Pfade im Knoten gelten ab dem Vault. Den kennt die Oberfläche nur aus einem vorhandenen Dateiknoten; gibt es
   * keinen, gilt der Pfad zunächst ab der Umgebung, und sobald der Hauptprozess das Ziel meldet, wird er berichtigt.
   */
  function knownVault(): string | undefined {
    for (const n of canvas.doc.value?.nodes ?? []) {
      const resolved = n.type === 'file' && n.file ? files.value[n.file]?.path : undefined
      const vault = n.file && resolved !== undefined ? vaultFrom(n.file, resolved) : undefined
      if (vault !== undefined) return vault
    }
    return undefined
  }
  let fileCounter = 0
  const fileFixes = createPendingFileFixes()
  async function addFile(picked: string): Promise<void> {
    searching.value = false
    const vault = knownVault()
    const file = fileValueFor(picked, vault)
    const undoGroup = `file:${++fileCounter}`
    // Anlegen und Berichtigen des Pfads sind ein Schritt: Rückgängig ließe sonst den Pfad ab der Umgebung stehen.
    // Ein Ticket des Backlogs wird zur Ticketkarte; gespeichert wird nur die Art, nie Titel oder Status.
    const ticket = backlog.tickets.some((one) => one.path === picked) ? { minimap: ticketExtension() } : {}
    const box = centeredBox(FILE_NODE_SIZE, centerOfSurface())
    const id = await insert({ type: 'file', file, ...box, ...ticket }, { undoGroup })
    if (id !== undefined && vault === undefined) fileFixes.add(id, picked, undoGroup)
  }
  watch(files, () => {
    for (const { id, file, undoGroup } of fileFixes.settle(canvas.doc.value, (path) => files.value[path]?.path)) {
      canvas.apply((d) => setNodeFields(d, [id], { file }), { undoGroup })
    }
  })

  // Was die Stilleiste an der Auswahl ändert.
  function onNodeFields(fields: Patch<CanvasNode>): void {
    const ids = selection.value.nodes
    canvas.apply((d) => setNodeFields(d, ids, fields))
  }
  function onNodeStyle(key: string, value: string | undefined): void {
    const ids = selection.value.nodes
    canvas.apply((d) => setNodeStyle(d, ids, key, value))
  }
  function onEdgeFields(fields: Patch<CanvasEdge>): void {
    const ids = selection.value.edges
    canvas.apply((d) => setEdgeFields(d, ids, fields))
  }
  function onEdgeStyle(key: string, value: string | undefined): void {
    const ids = selection.value.edges
    canvas.apply((d) => setEdgeStyle(d, ids, key, value))
  }
  function onFlip(): void {
    const id = selection.value.edges[0]
    if (id !== undefined) canvas.apply((d) => flipEdge(d, id))
  }
  /** Doppelklick auf die leere Fläche legt einen Textknoten an der Mausposition an. */
  function onDoubleClick(event: MouseEvent): void {
    if (!doubleClickAddsText(canvas.canEdit.value, event.target)) return
    void addText(flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }
  /** Doppelklick auf einen Textknoten bearbeitet seinen Text. */
  function onNodeDoubleClick({ node }: { node: { id: string; type?: string | undefined } }): void {
    const found = canvas.doc.value?.nodes.find((one) => one.id === node.id)
    if (canvas.canEdit.value && found && hasEditableText(found)) edit.begin(node.id)
  }
  /** Pfeiltasten: Aufeinanderfolgende Schritte auf derselben Auswahl sind ein Schritt im Verlauf. */
  function moveBy(dx: number, dy: number): void {
    const chosen = selection.value
    const undoGroup = `arrows:${[...chosen.nodes].sort().join(',')}`
    canvas.apply((d) => moveSelection(d, chosen, dx, dy), { undoGroup })
  }

  return {
    selectedNodes,
    selectedEdges,
    selection,
    hasSelection,
    remove,
    addText,
    addSticky,
    addGroup,
    addLink,
    searching,
    addFile,
    onNodeFields,
    onNodeStyle,
    onEdgeFields,
    onEdgeStyle,
    onFlip,
    moveBy,
    onDoubleClick,
    onNodeDoubleClick
  }
}
