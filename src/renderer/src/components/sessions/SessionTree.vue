<script setup lang="ts">
/**
 * Der Reiter „Sessions“ der Seitenleiste (sessions/42): ein Feld „Session
 * suchen“ und darunter die Sessions des Ordners als Baum. Zeilen zeigen nur
 * den Status-Punkt; das Wort steht im `aria-label` und im Tooltip. Ein Klick
 * öffnet eine Session im Vollbild, Rechtsklick zeigt das Kontextmenü.
 * Eine oberste Session lässt sich auf eine Feature- oder Ticket-Zeile ziehen
 * und hängt danach dort, auf „Ohne Ticket“ an nichts mehr (sessions/54,
 * sessions/55); „Verknüpfen …“ im Kontextmenü öffnet die Auswahl. Ganz
 * unten stehen die Shells des Fensters unter „Terminals“ (terminal/45); ein
 * Klick öffnet sie wie ihre Kachel.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { useSessionTreeArchive } from '../../composables/use-session-tree-archive'
import { useSessionTreeDrag } from '../../composables/use-session-tree-drag'
import { useSessionTreeFolds } from '../../composables/use-session-tree-folds'
import { useSessionTreeKeys } from '../../composables/use-session-tree-keys'
import { useSessionTreeMenu } from '../../composables/use-session-tree-menu'
import { useSessionTreeTip } from '../../composables/use-session-tree-tip'
import {
  ancestorKeys,
  carriedKeys,
  renamedKeys,
  sessionTree,
  shellKey,
  visibleRows,
  type TreeNode as AnyTreeNode,
  type TreeRow as AnyTreeRow
} from '../../sessions/session-tree'
import { movedKey, movedSessionId, withMovedKey } from '../../sessions/session-tree-rows'
import { busyWordOf, rowLabel, type TreeLabelFacts } from '../../sessions/session-tree-labels'
import { titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { shellStateWord } from '../../terminal/shell-facts'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import { useDrawerStore } from '../../stores/drawer'
import { useViewStore } from '../../stores/view'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import SessionTreeEmpty from './SessionTreeEmpty.vue'
import SessionTreeRow from './SessionTreeRow.vue'
import SessionTreeRowError from './SessionTreeRowError.vue'
import SessionTreeSearch from './SessionTreeSearch.vue'
import SessionTreeTip from './SessionTreeTip.vue'
import ContextMenu from '../ui/ContextMenu.vue'

type TreeNode = AnyTreeNode<Session>
type TreeRow = AnyTreeRow<Session>
type SessionRow = TreeRow & { node: Extract<TreeNode, { kind: 'session' }> }
type ShellNode = Extract<TreeNode, { kind: 'shell' }>

const props = defineProps<{
  currentId?: string | undefined
  /** Bezug für die gemerkten zugeklappten Zeilen; ohne sie gilt der Zustand nur, solange das Fenster offen ist. */
  environmentPath?: string | undefined
}>()
const emit = defineEmits<{
  open: [session: Session]
  'open-beside': [session: Session]
  'open-ticket': [path: string]
  'new-ticket-session': [path: string]
  'new-feature-session': [id: string]
  'new-session': []
}>()

const store = useSessionsStore()
/** Nur für die Gruppe „Terminals“: Shells zählen nirgends mit (Entscheidung 12). */
const shells = useShellsStore()
const terminals = useTerminalsStore()
const board = useWorkflowStateStore()
const drawer = useDrawerStore()
const mainView = useViewStore()
const t = useMessages()
const now = useNow()

const tree = useTemplateRef('tree')
const search = useTemplateRef('search')
/** Der leere Baum mit seinem Knopf („Neue Session“, „Suche leeren“). */
const empty = useTemplateRef('empty')
const query = ref('')
const searching = computed(() => !!query.value.trim())
/** Die Zeile mit dem wandernden Tabindex. */
const focusKey = ref<string>()
/** Die Session, die sich zuletzt nicht öffnen ließ: Ihre Zeile zeigt den Grund. */
const failedId = ref<string>()
/** Zählt die Fehlschläge, damit Vorleser auch einen wiederholten melden. */
const failures = ref(0)

const nodes = computed(() =>
  sessionTree<Session>(
    {
      sessions: store.sessions ?? [],
      tickets: board.tickets,
      features: board.features,
      titleOf,
      shells: shells.shells.map(({ id, state }) => ({ id, title: shells.titleOf(id), ended: state !== 'open' })),
      query: query.value,
      now: now.value
    },
    { loose: t.value.sidebar.loose, hosted: t.value.sidebar.hosted, terminals: t.value.sidebar.shells.group }
  )
)
const { collapsed, openFolds, setOpen, toggle, collapseAll } = useSessionTreeFolds(
  () => props.environmentPath,
  nodes,
  searching
)
const hasEntries = computed(() => nodes.value.some((node) => node.kind !== 'terminals' || node.children.length > 0))

const rows = computed(() =>
  visibleRows(nodes.value, {
    collapsed: collapsed.value,
    openFolds: openFolds.value,
    searching: searching.value
  })
)

const currentKey = computed(() => props.currentId && `s:${props.currentId}`)
const activeKey = computed(() => {
  const keys = rows.value.map(({ node }) => node.key)
  if (focusKey.value && keys.includes(focusKey.value)) return focusKey.value
  if (currentKey.value && keys.includes(currentKey.value)) return currentKey.value
  return keys[0]
})

const rowOf = (key: string | undefined): TreeRow | undefined =>
  key === undefined ? undefined : rows.value.find(({ node }) => node.key === key)
const rowElement = (key: string | undefined): HTMLElement | undefined =>
  (key && tree.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)) || undefined

function focusRow(key: string | undefined): void {
  if (!key) return
  focusKey.value = key
  void nextTick(() => {
    const element = rowElement(key)
    element?.focus()
    element?.scrollIntoView({ block: 'nearest' })
  })
}

/** Ändert sich der Baum, bleibt der Fokus in ihm, auch wenn seine Zeile wegfällt. */
watch(rows, async () => {
  const focused = document.activeElement
  const inTree = !!focused && !!tree.value?.contains(focused)
  await nextTick()
  if (inTree && !tree.value?.contains(document.activeElement)) rowElement(activeKey.value)?.focus()
})

// ---------- Texte je Zeile ----------

const sessionOf = (node: TreeNode): Session | undefined => (node.kind === 'session' ? node.session : undefined)

/** Steht die Session schon in einem Feld der Anordnung (app-rahmen/39)? */
const inField = (session: Session): boolean => mainView.sessionsInPanes.has(session.id)

const shellOf = (node: TreeNode): ShellNode | undefined => (node.kind === 'shell' ? node : undefined)

/** Wie bei Sessions: im Feld, wenn sie in einem Feld der gezeigten Anordnung steht. */
const shellInField = (id: string): boolean => shells.paneOf(id) !== undefined

const inFieldRow = (row: TreeRow): boolean => {
  const shell = shellOf(row.node)
  if (shell) return shellInField(shell.shell.id)
  return !!sessionOf(row.node) && inField(sessionOf(row.node)!)
}

/** Die Shell im aktiven Feld ist hervorgehoben wie die aktuelle Session. */
const currentRow = (row: TreeRow): boolean => {
  const shell = shellOf(row.node)
  return shell ? shells.hasKeys(shell.shell.id) : row.node.key === currentKey.value
}

/** Der Zustand der Shell als Wort, ohne Farbe allein (Entscheidung 8). */
function shellWord(id: string): string {
  return shellStateWord(shells.byId(id) ?? { state: 'ended' }, t.value.environment.shell)
}

const { archivingFolds, sessionBusyWord, archive, archiveAll } = useSessionTreeArchive()
const { tip, tipNode, tipShellWord, scheduleTip, scrolled, hideTip } = useSessionTreeTip({
  rowOf,
  menuOpen: () => !!menu.value,
  shellWord
})
const { linkDrag, draggableRow, dragStarted, dragEnded } = useSessionTreeDrag({ inField, inFieldRow, hideTip })

/** Was die Zeilen über den Baum hinaus sagen (`session-tree-labels.ts`). */
const labelFacts = computed<TreeLabelFacts>(() => ({
  words: t.value,
  inField,
  shellInField,
  shellWord,
  sessionBusy: sessionBusyWord,
  foldArchiving: (key) => archivingFolds.value.has(key)
}))
const labelOf = (row: TreeRow): string => rowLabel(row, labelFacts.value)
const busyWord = (node: TreeNode): string | undefined => busyWordOf(node, labelFacts.value)

// ---------- Auf- und Zuklappen ----------

/** Deckt eine Session im Baum auf (Strg+Umschalt+A), ohne den Fokus zu nehmen. */
async function reveal(sessionId: Session['id']): Promise<void> {
  const key = `s:${sessionId}`
  // Verbirgt die Suche die Session, gilt die Suche nicht mehr.
  if (searching.value && !ancestorKeys(nodes.value, key)) {
    query.value = ''
    // Erst danach den Fokus setzen: Das Leeren der Suche setzt ihn zurück.
    await nextTick()
  }
  const above = ancestorKeys(nodes.value, key)
  if (!above) return
  collapsed.value = new Set([...collapsed.value].filter((one) => !above.includes(one)))
  openFolds.value = new Set([...openFolds.value, ...above.filter((one) => one.startsWith('fold:'))])
  focusKey.value = key
  await nextTick()
  rowElement(key)?.scrollIntoView({ block: 'nearest' })
}

// ---------- Öffnen ----------

function openSession(session: Session): void {
  hideTip()
  if (!canOpen(session) && !terminals.openIds.includes(session.id)) {
    failedId.value = session.id
    failures.value++
    focusRow(`s:${session.id}`)
    return
  }
  failedId.value = undefined
  focusKey.value = `s:${session.id}`
  emit('open', session)
}

/** Ein Terminal aus dem Baum öffnet sich in der Detailansicht. */
function openShell(id: string): void {
  hideTip()
  failedId.value = undefined
  focusKey.value = shellKey(id)
  void mainView
    .showDetail({ kind: 'shell', shell: id })
    .then((shown) => shown && drawer.close({ focusWorkspace: true }))
}

function newTerminal(node: TreeNode): void {
  setOpen(node, true)
  shells.openHere()
  drawer.close({ focusWorkspace: true })
}

/** „Erneut versuchen“: Kennt Minimap den Ort inzwischen, geht sie auf. */
function retry(sessionId: Session['id']): void {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (session) openSession(session)
  else failedId.value = undefined
}

function activate(row: TreeRow): void {
  const session = sessionOf(row.node)
  const shell = shellOf(row.node)
  if (session) openSession(session)
  else if (shell) openShell(shell.shell.id)
  else toggle(row)
}

function clicked(row: TreeRow, event: MouseEvent): void {
  focusKey.value = row.node.key
  const onChevron = (event.target as Element).closest('.chevron')
  if (row.node.kind === 'session' && !onChevron) openSession(row.node.session)
  else if (row.node.kind === 'shell') openShell(row.node.shell.id)
  else toggle(row)
}

// ---------- Tastatur und Suchfeld ----------

const { navigate, focusTree, focusSearch, searchKeydown, clearSearch } = useSessionTreeKeys({
  rows,
  activeKey,
  searching,
  query,
  focusRow,
  setOpen,
  activate,
  openSession,
  openShell,
  openMenu: (event, row) => openMenuFromKeyboard(event, row),
  hideTip,
  search: () => search.value,
  focusEmptyAction: () => !!empty.value?.focusAction()
})

watch(query, () => {
  focusKey.value = undefined
  failedId.value = undefined
})

/**
 * Bekommt eine Session eine neue ID (Fortsetzen, `/bg`), wandert die alte in `replaces`.
 * Fokus, Zugeklapptes, offenes Menü und Tooltip und der Fehler ihrer Zeile ziehen mit um.
 */
watch(
  () => store.sessions,
  (sessions) => {
    const renamed = renamedKeys(sessions ?? [])
    if (renamed.size) carryRenamed(renamed)
    dropStaleFailure(sessions)
  }
)

function carryRenamed(renamed: ReadonlyMap<string, string>): void {
  // Nur bei einer Änderung schreiben: Jedes Setzen landet in den Einstellungen.
  const carried = carriedKeys(collapsed.value, renamed)
  if (carried) collapsed.value = carried
  openFolds.value = carriedKeys(openFolds.value, renamed) ?? openFolds.value
  focusKey.value = movedKey(focusKey.value, renamed)
  failedId.value = movedSessionId(failedId.value, renamed)
  menu.value = withMovedKey(menu.value, renamed)
  tip.value = withMovedKey(tip.value, renamed)
}

/** Ist die Session weg oder lässt sie sich inzwischen öffnen, gilt ihr Fehler nicht mehr. */
function dropStaleFailure(sessions: readonly Session[] | undefined): void {
  const failed = failedId.value && sessions?.find(({ id }) => id === failedId.value)
  if (failedId.value && (!failed || canOpen(failed))) failedId.value = undefined
}

// ---------- Tooltip ----------

/** Zeigt die Zeile darunter, warum sich ihre Session nicht öffnen ließ? */
const failedHere = (row: TreeRow): row is SessionRow =>
  row.node.kind === 'session' && failedId.value === row.node.session.id

function describedBy(row: TreeRow): string | undefined {
  const ids = [
    tipNode.value?.key === row.node.key && 'session-tree-tip',
    failedHere(row) && 'session-tree-error'
  ].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}

function focusedRow(row: TreeRow, event: FocusEvent): void {
  focusKey.value = row.node.key
  const element = event.target as HTMLElement
  if (element.matches(':focus-visible')) scheduleTip(row, element)
}

// ---------- Kontextmenü ----------

const { menu, menuView, showMenu, openMenuFromKeyboard, closeMenu } = useSessionTreeMenu({
  rowOf,
  rowElement,
  focusKey,
  focusRow,
  focusTree,
  hideTip,
  searching,
  labelOf,
  openSession,
  toggle,
  newTerminal,
  archive,
  archiveAll,
  archivingFolds,
  emits: {
    openBeside: (session) => emit('open-beside', session),
    openTicket: (path) => emit('open-ticket', path),
    newTicketSession: (path) => emit('new-ticket-session', path),
    newFeatureSession: (id) => emit('new-feature-session', id),
    newSession: () => emit('new-session')
  }
})

defineExpose({ focusTree, focusSearch, collapseAll, reveal })
</script>

<template>
  <div class="session-tree-panel">
    <SessionTreeSearch ref="search" v-model="query" @keydown="searchKeydown">
      <slot name="beside-search" />
    </SessionTreeSearch>
    <!-- Zwischen Suche und Baum: „Alle Sessions“ und „Features“ der Seitenleiste (SidePanel.vue). -->
    <slot name="above-tree" />
    <div class="scroller" @scroll="scrolled">
      <p v-if="failedId" id="session-tree-error" :key="failures" class="visually-hidden" role="alert">
        {{ t.sidebar.cannotOpen }} {{ t.sidebar.retryHint }}
      </p>
      <SessionTreeEmpty
        v-if="!hasEntries"
        ref="empty"
        :query="query"
        :searching="searching"
        @clear="clearSearch"
        @new-session="emit('new-session')"
      />
      <ul
        id="session-tree"
        ref="tree"
        role="tree"
        :aria-label="t.sidebar.sessions"
        @keydown="navigate"
        @mouseleave="hideTip"
        @mousedown="hideTip"
      >
        <template v-for="row in rows" :key="row.node.key">
          <SessionTreeRow
            :row="row"
            :query="query"
            :active="row.node.key === activeKey"
            :current="currentRow(row)"
            :in-field="inFieldRow(row)"
            :busy="busyWord(row.node)"
            :draggable="draggableRow(row)"
            :aria-label="labelOf(row)"
            :aria-describedby="describedBy(row)"
            :class="{ 'drop-target': row.node.key === linkDrag.dropKey.value }"
            @open-ticket="emit('open-ticket', $event)"
            @new-terminal="newTerminal(row.node)"
            @click="clicked(row, $event)"
            @contextmenu.prevent="showMenu(row, $event.clientX, $event.clientY)"
            @mouseenter="scheduleTip(row, $event.currentTarget as HTMLElement)"
            @dragstart="dragStarted(row, $event)"
            @dragend="dragEnded"
            @dragover="linkDrag.over(row, $event)"
            @dragleave="linkDrag.leave(row)"
            @drop="linkDrag.drop(row, $event)"
            @focus="focusedRow(row, $event)"
            @blur="hideTip"
          />
          <SessionTreeRowError v-if="failedHere(row)" @retry="retry(row.node.session.id)" />
        </template>
      </ul>
    </div>
    <SessionTreeTip
      v-if="tip && tipNode"
      ref="tipBox"
      :node="tipNode"
      :top="tip.top"
      :left="tip.left"
      :shell-word="tipShellWord"
    />
    <ContextMenu
      v-if="menu && menuView"
      :key="menu.id"
      :items="menuView.items"
      :x="menu.x"
      :y="menu.y"
      :label="menuView.label"
      :focus-first="menu.keyboard"
      @close="closeMenu"
    />
  </div>
</template>

<style scoped>
.session-tree-panel {
  --sidebar-row-end: 4px;
  --sidebar-action-inset: 2px;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
}

ul {
  margin: 0;
  padding: 0 var(--sidebar-row-end) 8px 8px;
  list-style: none;
}

/* Eine Feature- oder Ticket-Zeile, die die gezogene Session aufnähme. */
.drop-target {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  background: var(--selected);
}
</style>
