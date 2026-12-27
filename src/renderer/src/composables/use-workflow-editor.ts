import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { editWorkflow, replaceWorkflow, type WorkflowHistory } from '../../../shared/workflows/edit'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { Point } from '../../../shared/canvas/geometry'
import {
  addElement,
  changeFlow,
  copyElements,
  deleteElements,
  link,
  moveElements,
  pasteElements,
  withLaneMembers,
  type ElementKind
} from '../workflows/diagram'
import { arrange } from '../workflows/layout'
import { workflowGraph } from '../workflows/graph'
import { useCanvasSurface } from './use-canvas-surface'
import { useCanvasKeys } from './use-canvas-keys'
import { isTypingTarget } from '../util/typing-target'

interface EditorOptions {
  history: Ref<WorkflowHistory>
  selectedId: Ref<string | undefined>
  editable: () => boolean
  active: () => boolean
  statuses: () => Record<string, string>
}

export function useWorkflowEditor({ history, selectedId, editable, active, statuses }: EditorOptions) {
  const root = ref<HTMLElement>()
  const inspector = ref<HTMLElement>()
  const palette = ref(true)
  const inspecting = ref(true)
  const checking = ref(false)
  const invalid = ref(false)
  const scope = ref<string>()
  const source = ref<string>()
  const appending = ref(false)
  const doc = computed(() => history.value.present)
  const parent = computed(() => doc.value.nodes.find((n) => n.id === scope.value))
  const node = computed(() => doc.value.nodes.find((n) => n.id === selectedId.value))
  const marker = 'flow-' + crypto.randomUUID()
  const graph = computed(() =>
    workflowGraph(doc.value, parent.value?.id, editable(), { select: activate, append }, statuses(), marker)
  )
  const controller = useCanvasSurface({
    graph,
    editable,
    expand: (ids) => withLaneMembers(doc.value, ids),
    move,
    connect: (action) => {
      if (action.kind === 'connect') commit(link(doc.value, action.fromNode, action.toNode))
      else
        commit(
          changeFlow(
            doc.value,
            action.edge,
            action.end === 'from' ? { sourceId: action.node } : { targetId: action.node }
          )
        )
    }
  })
  const { flow, selection } = controller
  const ids = computed(() => [...selection.value.nodes, ...selection.value.edges])
  const chosen = computed(() => (ids.value.length ? ids.value : selectedId.value ? [selectedId.value] : []))
  const contents = computed(() => doc.value.nodes.filter((n) => n.parentId === parent.value?.id))

  function cancel() {
    source.value = undefined
    appending.value = false
    invalid.value = false
  }
  function clear() {
    cancel()
    controller.clearSelection()
    selectedId.value = undefined
  }
  function commit(updated: WorkflowDefinition) {
    if (!editable()) return false
    const result = replaceWorkflow(history.value, updated)
    if (updated === doc.value || 'reason' in result) {
      invalid.value = true
      return false
    }
    invalid.value = false
    history.value = result
    return true
  }
  function move(keys: string[], dx: number, dy: number) {
    cancel()
    if (keys.length) commit(moveElements(doc.value, keys, dx, dy))
  }
  function step(kind: 'undo' | 'redo') {
    if (!editable()) return
    const result = editWorkflow(history.value, { kind })
    if ('reason' in result) return
    clear()
    history.value = result
  }
  function remove() {
    if (commit(deleteElements(doc.value, chosen.value))) clear()
  }
  function select(id: string) {
    const item = graph.value.nodes.find((n) => n.id === id)
    const edge = graph.value.edges.find((e) => e.id === id)
    if (!item && !edge) return
    controller.clearSelection()
    if (item) flow.addSelectedNodes([item])
    if (edge) flow.addSelectedEdges([edge])
    selectedId.value = id
  }
  watch(ids, (current) => {
    selectedId.value = current[0]
  })
  // Auswahl und Ziehen allein dürfen nie eine Verbindung anlegen.
  function activate(id: string, pointer = false) {
    if (source.value && !appending.value && id !== source.value) {
      const from = source.value
      cancel()
      commit(link(doc.value, from, id))
    }
    if (!pointer) select(id)
  }
  function append(id: string) {
    select(id)
    source.value = id
    appending.value = true
    palette.value = true
  }
  function connect() {
    if (!node.value) return
    source.value = node.value.id
    appending.value = false
  }
  function position(from: string | undefined) {
    const last = contents.value.find((n) => n.id === from) ?? contents.value.at(-1)
    return last ? { x: last.x + last.width + 96, y: last.y } : { x: 70, y: 88 }
  }
  async function add(kind: ElementKind, at?: Point) {
    const from = appending.value ? source.value : undefined
    const point = at ?? position(from)
    cancel()
    const updated = addElement(doc.value, kind, point, parent.value?.id, from)
    if (!commit(updated)) return
    const item = kind === 'lane' ? updated.lanes.at(-1) : updated.nodes.at(-1)
    await nextTick()
    if (item) await focusElement(item.id)
  }

  async function fit() {
    await nextTick()
    await flow.fitView({ padding: 0.15, maxZoom: 1.2 })
  }
  async function showScope(id?: string) {
    clear()
    scope.value = id
    await fit()
  }
  function open(id: string) {
    if (doc.value.nodes.some((n) => n.id === id && n.kind === 'subprocess')) void showScope(id)
  }
  async function focusElement(id: string) {
    const edge = doc.value.flows.find((e) => e.id === id)
    const shape = [...doc.value.nodes, ...doc.value.lanes].find((n) => n.id === (edge?.sourceId ?? id))
    if (!shape) {
      root.value?.focus()
      return
    }
    if (shape.parentId !== parent.value?.id) await showScope(shape.parentId)
    await nextTick()
    select(id)
    const target = doc.value.nodes.find((n) => n.id === edge?.targetId) ?? shape
    const x = (shape.x + shape.width / 2 + target.x + target.width / 2) / 2
    const y = (shape.y + shape.height / 2 + target.y + target.height / 2) / 2
    await flow.setCenter(x, y, { zoom: flow.viewport.value.zoom })
    await nextTick()
    const candidates = root.value?.querySelectorAll<HTMLElement>('[data-workflow-element]')
    Array.from(candidates ?? [])
      .find((el) => el.dataset['workflowElement'] === id)
      ?.focus({ preventScroll: true })
  }
  function layout() {
    if (commit(arrange(doc.value, parent.value?.id))) void fit()
  }
  const clipboard = ref<ReturnType<typeof copyElements>>()
  let offset = 0
  function copy() {
    clipboard.value = copyElements(doc.value, chosen.value)
    offset = 0
  }
  async function paste() {
    if (!clipboard.value) return
    offset += 32
    const pasted = pasteElements(doc.value, clipboard.value, parent.value?.id, offset)
    const id = pasted.nodes[doc.value.nodes.length]?.id ?? pasted.lanes[doc.value.lanes.length]?.id
    if (commit(pasted) && id) await focusElement(id)
  }
  async function toggleFocus(event: KeyboardEvent) {
    if (inspector.value?.contains(event.target as Node)) {
      const id = selectedId.value ?? contents.value[0]?.id
      if (id) await focusElement(id)
      else root.value?.focus()
    } else {
      inspecting.value = true
      await nextTick()
      inspector.value?.focus()
    }
  }
  function key(event: KeyboardEvent) {
    if (!active() || event.defaultPrevented || event.isComposing) return
    if (event.key === 'F6') {
      event.preventDefault()
      void toggleFocus(event)
      return
    }
    if (isTypingTarget(event.target as HTMLElement) || !editable()) return
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    const letter = event.key.toLowerCase()
    if (letter === 'c') copy()
    else if (letter === 'v') void paste()
    else return
    event.preventDefault()
  }
  useCanvasKeys({
    root: () => root.value,
    usable: () => true,
    active,
    editable,
    hasSelection: () => chosen.value.length > 0,
    remove,
    clearSelection: clear,
    selectAll: controller.selectAll,
    undo: () => step('undo'),
    redo: () => step('redo'),
    move: (dx, dy) => move(selection.value.nodes, dx, dy)
  })
  watch(
    () => doc.value.id,
    () => {
      clear()
      scope.value = undefined
      clipboard.value = undefined
      checking.value = false
      void fit()
    }
  )
  watch(editable, cancel)
  return {
    tools: { parent, showScope, checking, contents, step, layout },
    controller,
    marker,
    doc,
    node,
    chosen,
    clipboard,
    root,
    inspector,
    palette,
    inspecting,
    invalid,
    source,
    appending,
    commit,
    remove,
    append,
    connect,
    add,
    fit,
    open,
    focusElement,
    copy,
    paste,
    key,
    cancel
  }
}
