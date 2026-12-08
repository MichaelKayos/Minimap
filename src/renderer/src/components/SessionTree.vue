<script setup lang="ts">
/**
 * Der Reiter „Sessions“ der Seitenleiste (sessions/42): ein Feld „Session
 * suchen“ und darunter die Sessions des Ordners als Baum. Zeilen zeigen nur
 * den Status-Punkt; das Wort steht im `aria-label` und im Tooltip. Ein Klick
 * öffnet eine Session im Vollbild, Rechtsklick zeigt das Kontextmenü.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { renameBlock, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { m, useMessages } from '../i18n'
import { useNow } from '../now'
import { reportError } from '../report-error'
import { readableError } from '../readable-error'
import {
  ancestorKeys,
  firstSession,
  sessionTree,
  visibleRows,
  type SessionNode,
  type TreeNode,
  type TreeRow
} from '../session-tree'
import { statusClass, statusWord, titleOf } from '../status'
import { useSessionsStore } from '../stores/sessions'
import { canOpen, stopOption, useTerminalsStore } from '../stores/terminals'
import { useWorkflowStore } from '../stores/workflow'
import AppIcon from './AppIcon.vue'
import TreeMenu, { type MenuItem } from './TreeMenu.vue'

const props = defineProps<{ currentId?: string | undefined }>()
const emit = defineEmits<{
  open: [session: Session]
  'open-beside': [session: Session]
  'open-ticket': [path: string]
  'new-ticket-session': [path: string]
  'new-session': []
}>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const workflow = useWorkflowStore()
const t = useMessages()
const now = useNow()

const tree = useTemplateRef('tree')
const search = useTemplateRef('search')
const scroller = useTemplateRef('scroller')
const query = ref('')
const searching = computed(() => !!query.value.trim())
const collapsed = ref(new Set<string>())
const openFolds = ref(new Set<string>())
/** Die Zeile mit dem wandernden Tabindex. */
const focusKey = ref<string>()
/** Die Session, die sich zuletzt nicht öffnen ließ: Ihre Zeile zeigt den Grund. */
const failedId = ref<string>()

const nodes = computed(() => sessionTree({
  sessions: store.sessions ?? [],
  tickets: workflow.tickets,
  features: workflow.features,
  titleOf,
  query: query.value,
  now: now.value
}, t.value.sidebar.loose))

const rows = computed(() => visibleRows(nodes.value, {
  collapsed: collapsed.value,
  openFolds: openFolds.value,
  searching: searching.value
}))

const currentKey = computed(() => props.currentId && `s:${props.currentId}`)
const activeKey = computed(() => {
  const keys = rows.value.map(({ node }) => node.key)
  if (focusKey.value && keys.includes(focusKey.value)) return focusKey.value
  if (currentKey.value && keys.includes(currentKey.value)) return currentKey.value
  return keys[0]
})

const rowId = (key: string): string => `session-tree-${key.replace(/[^\w-]/g, '_')}`
const rowElement = (key: string | undefined): HTMLElement | undefined =>
  (key && tree.value?.querySelector<HTMLElement>(`#${CSS.escape(rowId(key))}`)) || undefined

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

const sessionOf = (node: TreeNode): Session | undefined => (node.kind === 'session' ? (node.session as Session) : undefined)

function sessionLabel(session: Session, title: string): string {
  const words = t.value.sidebar
  const count = session.subagents?.length ?? 0
  return [title, statusWord(session.status), count ? words.subagents(count) : ''].filter(Boolean).join(', ')
}

function labelOf(row: TreeRow): string {
  const { node } = row
  const words = t.value.sidebar
  const needs = (n: { needsYou: boolean }): string => (n.needsYou ? `, ${words.needsYou(countNeeds(node))}` : '')
  if (node.kind === 'session') return sessionLabel(node.session as Session, node.title)
  if (node.kind === 'fold') return words.endedLabel(node.children.length)
  if (node.kind === 'ticket') {
    const prefix = node.featureTitle ? `${node.featureTitle}, ` : ''
    return `${prefix}${words.ticket(node.ticket.number, node.ticket.title)}${needs(node)}`
  }
  return `${node.title}${needs(node)}`
}

function countNeeds(node: TreeNode): number {
  const own = node.kind === 'session' && node.session.status === 'needs-you' ? 1 : 0
  return own + node.children.reduce((sum, child) => sum + countNeeds(child), 0)
}

/** Ein Text in Teilen, das Gesuchte markiert. */
function parts(text: string): { text: string; hit: boolean }[] {
  const wanted = query.value.trim().toLocaleLowerCase()
  const at = wanted ? text.toLocaleLowerCase().indexOf(wanted) : -1
  if (at < 0) return [{ text, hit: false }]
  return [
    { text: text.slice(0, at), hit: false },
    { text: text.slice(at, at + wanted.length), hit: true },
    { text: text.slice(at + wanted.length), hit: false }
  ].filter((part) => part.text)
}

// ---------- Auf- und Zuklappen ----------

function setOpen(node: TreeNode, open: boolean): void {
  if (node.kind === 'fold') {
    const next = new Set(openFolds.value)
    if (open) next.add(node.key)
    else next.delete(node.key)
    openFolds.value = next
    return
  }
  const next = new Set(collapsed.value)
  if (open) next.delete(node.key)
  else next.add(node.key)
  collapsed.value = next
}

function toggle(row: TreeRow): void {
  if (row.expanded === undefined || searching.value) return
  setOpen(row.node, !row.expanded)
}

/** „Alle zuklappen“: jede Überschrift und Session mit Kindern, auch „n beendet“. */
function collapseAll(): void {
  const keys = new Set<string>()
  const walk = (list: readonly TreeNode[]): void => list.forEach((node) => {
    if (node.kind !== 'fold' && node.children.length) keys.add(node.key)
    walk(node.children)
  })
  walk(nodes.value)
  collapsed.value = keys
  openFolds.value = new Set()
}

/** Deckt eine Session im Baum auf (Strg+Umschalt+A), ohne den Fokus zu nehmen. */
async function reveal(sessionId: string): Promise<void> {
  const key = `s:${sessionId}`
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
    focusRow(`s:${session.id}`)
    return
  }
  failedId.value = undefined
  focusKey.value = `s:${session.id}`
  emit('open', session)
}

/** „Erneut versuchen“: Kennt Minimap den Ort inzwischen, geht sie auf. */
function retry(sessionId: string): void {
  const session = store.sessions?.find(({ id }) => id === sessionId)
  if (session) openSession(session)
  else failedId.value = undefined
}

function activate(row: TreeRow): void {
  const session = sessionOf(row.node)
  if (session) openSession(session)
  else toggle(row)
}

function clicked(row: TreeRow, event: MouseEvent): void {
  focusKey.value = row.node.key
  const onChevron = (event.target as Element).closest('.chevron')
  if (row.node.kind === 'session' && !onChevron) openSession(row.node.session as Session)
  else toggle(row)
}

function ticketClicked(row: TreeRow, event: MouseEvent): void {
  if (row.node.kind !== 'ticket') return
  event.stopPropagation()
  emit('open-ticket', row.node.ticket.path)
}

// ---------- Tastatur ----------

const typed = { text: '', at: 0 }

function rowLabelText(row: TreeRow): string {
  const { node } = row
  if (node.kind === 'session') return node.title
  if (node.kind === 'ticket') return node.ticket.title
  if (node.kind === 'fold') return t.value.sidebar.ended(node.children.length)
  return node.title
}

function typeAhead(key: string, index: number): void {
  const time = Date.now()
  typed.text = time - typed.at > 700 ? key.toLocaleLowerCase() : typed.text + key.toLocaleLowerCase()
  typed.at = time
  const list = rows.value
  const start = typed.text.length === 1 ? index + 1 : index
  const order = [...list.slice(start), ...list.slice(0, start)]
  const found = order.find((row) => rowLabelText(row).toLocaleLowerCase().startsWith(typed.text))
  if (found) focusRow(found.node.key)
}

/** `*`: alle Geschwister aufklappen. */
function expandSiblings(row: TreeRow): void {
  for (const sibling of rows.value.filter((one) => one.parentKey === row.parentKey && one.expanded === false)) {
    setOpen(sibling.node, true)
  }
}

function horizontal(row: TreeRow, index: number, key: string): void {
  if (key === 'ArrowRight') {
    if (row.expanded === false) setOpen(row.node, true)
    else if (row.expanded) focusRow(rows.value[index + 1]?.node.key)
  } else if (row.expanded && !searching.value) setOpen(row.node, false)
  else focusRow(row.parentKey)
}

function navigate(event: KeyboardEvent): void {
  const index = rows.value.findIndex(({ node }) => node.key === activeKey.value)
  const row = rows.value[index]
  // Tasten auf „Erneut versuchen“ gehören dem Knopf.
  if (!(event.target as Element).matches('[role="treeitem"]')) return
  if (!row || event.altKey || event.ctrlKey || event.metaKey) return
  hideTip()
  const key = event.key
  const moves: Record<string, () => void> = {
    ArrowDown: () => focusRow(rows.value[index + 1]?.node.key),
    ArrowUp: () => focusRow(rows.value[index - 1]?.node.key),
    Home: () => focusRow(rows.value[0]?.node.key),
    End: () => focusRow(rows.value.at(-1)?.node.key),
    ArrowRight: () => horizontal(row, index, key),
    ArrowLeft: () => horizontal(row, index, key),
    Enter: () => activate(row),
    '*': () => expandSiblings(row),
    '/': () => focusSearch()
  }
  if ((key === 'F10' && event.shiftKey) || key === 'ContextMenu') return openMenuFromKeyboard(event, row)
  if (moves[key]) {
    event.preventDefault()
    moves[key]!()
  } else if ([...key].length === 1 && key !== ' ') {
    event.preventDefault()
    typeAhead(key, index)
  }
}

function focusTree(): void {
  const key = activeKey.value
  if (key) focusRow(key)
  else document.querySelector<HTMLElement>('.session-tree-panel .empty button')?.focus()
}

function focusSearch(): void {
  search.value?.focus()
  search.value?.select()
}

// ---------- Suchfeld ----------

function searchKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    const first = firstSession(rows.value)
    focusRow(first?.key ?? rows.value[0]?.node.key)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const first = firstSession(rows.value)
    if (first) openSession(first.session as Session)
  } else if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    event.stopPropagation()
    query.value = ''
  }
}

function clearSearch(): void {
  query.value = ''
  focusSearch()
}

watch(query, () => {
  focusKey.value = undefined
  failedId.value = undefined
})

/**
 * Bekommt eine Session eine neue ID (Fortsetzen, `/bg`), wandert die alte in `replaces`.
 * Fokus, Zugeklapptes und der Fehler ihrer Zeile ziehen mit um.
 */
watch(() => store.sessions, (sessions) => {
  const renamed = new Map<string, string>()
  for (const { id, replaces } of sessions ?? []) {
    for (const old of replaces ?? []) {
      renamed.set(`s:${old}`, `s:${id}`)
      renamed.set(`fold:s:${old}`, `fold:s:${id}`)
    }
  }
  const moved = (key: string): string => renamed.get(key) ?? key
  const carry = (keys: Set<string>): Set<string> | undefined =>
    [...keys].some((key) => renamed.has(key)) ? new Set([...keys].map(moved)) : undefined
  if (!renamed.size) return
  collapsed.value = carry(collapsed.value) ?? collapsed.value
  openFolds.value = carry(openFolds.value) ?? openFolds.value
  if (focusKey.value) focusKey.value = moved(focusKey.value)
  if (failedId.value) failedId.value = moved(`s:${failedId.value}`).slice(2)
})

// ---------- Tooltip ----------

const tip = ref<{ key: string; top: number; left: number; session: Session; title: string }>()
let tipTimer: ReturnType<typeof setTimeout> | undefined
const TIP_DELAY_MS = 500

function scheduleTip(row: TreeRow, element: HTMLElement | null): void {
  clearTimeout(tipTimer)
  if (tip.value?.key !== row.node.key) tip.value = undefined
  const session = sessionOf(row.node)
  if (!session || !element || menu.value) return
  tipTimer = setTimeout(() => {
    // Ist die Zeile inzwischen weg, gibt es nichts mehr zu zeigen; sonst den Stand von jetzt.
    if (!element.isConnected) return
    const now = store.sessions?.find(({ id }) => id === session.id) ?? session
    const box = element.getBoundingClientRect()
    const left = Math.min(box.right + 8, window.innerWidth - 330)
    tip.value = { key: row.node.key, top: box.top, left: Math.max(8, left), session: now, title: (row.node as SessionNode).title }
  }, TIP_DELAY_MS)
}

function describedBy(row: TreeRow): string | undefined {
  const ids = [
    tip.value?.key === row.node.key && 'session-tree-tip',
    row.node.kind === 'session' && failedId.value === row.node.session.id && 'session-tree-error'
  ].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}

function hideTip(): void {
  clearTimeout(tipTimer)
  tip.value = undefined
}

function focusedRow(row: TreeRow, event: FocusEvent): void {
  focusKey.value = row.node.key
  const element = event.target as HTMLElement
  if (element.matches(':focus-visible')) scheduleTip(row, element)
}

onBeforeUnmount(() => clearTimeout(tipTimer))

// ---------- Kontextmenü ----------

const menu = ref<{ items: MenuItem[]; x: number; y: number; label: string; key: string }>()

function sessionItems(session: Session, title: string): MenuItem[] {
  const words = t.value.sidebar.menu
  const blocked = renameBlock(session, m())
  const stoppable = stopOption(session)
  const ticket = workflow.tickets.find(({ sessions }) => sessions.includes(session.id) ||
    (session.replaces ?? []).some((id) => sessions.includes(id)))
  const ended = session.location === 'nowhere'
  return [
    { label: words.open, run: () => openSession(session), key: 'Enter' },
    { label: words.beside, run: () => emit('open-beside', session), disabled: !canOpen(session) },
    { label: words.rename, run: () => {
      // Der Dialog gibt den Fokus beim Schließen dorthin zurück, wo er beim Öffnen stand: auf die Zeile.
      rowElement(`s:${session.id}`)?.focus()
      terminals.openRename(session)
    }, disabled: !!blocked, title: blocked, separated: true },
    { label: words.archive, run: () => void archive(session, title) },
    ...(ticket ? [{ label: words.openTicket, run: () => emit('open-ticket', ticket.path) }] : []),
    ended
      ? { label: words.resume, run: () => resume(session), separated: true }
      : {
          label: words.stop,
          run: () => void terminals.stop(session),
          disabled: !stoppable || !!stoppable.blocked || terminals.pendingStops.has(session.id),
          title: stoppable?.blocked,
          danger: true,
          separated: true
        }
  ]
}

function headingItems(row: TreeRow): MenuItem[] {
  const words = t.value.sidebar.menu
  const fold: MenuItem = {
    label: row.expanded ? words.collapse : words.expand,
    run: () => toggle(row),
    disabled: row.expanded === undefined || searching.value
  }
  if (row.node.kind !== 'ticket') return [fold]
  const { path } = row.node.ticket
  return [
    { label: words.openTicket, run: () => emit('open-ticket', path) },
    { label: words.newSession, run: () => emit('new-ticket-session', path) },
    { ...fold, separated: true }
  ]
}

function showMenu(row: TreeRow, x: number, y: number): void {
  hideTip()
  focusKey.value = row.node.key
  const session = sessionOf(row.node)
  const title = session ? (row.node as SessionNode).title : labelOf(row)
  menu.value = {
    key: row.node.key,
    x,
    y,
    label: t.value.sidebar.menuLabel(title),
    items: session ? sessionItems(session, title) : headingItems(row)
  }
}

function openMenuFromKeyboard(event: KeyboardEvent, row: TreeRow): void {
  event.preventDefault()
  const box = rowElement(row.node.key)?.getBoundingClientRect()
  showMenu(row, (box?.left ?? 0) + 24, box?.bottom ?? 0)
}

function closeMenu(restoreFocus: boolean): void {
  const key = menu.value?.key
  menu.value = undefined
  if (restoreFocus) focusRow(key)
}

function resume(session: Session): void {
  void terminals.choose({ sessionId: session.id, action: 'resume' })
}

async function archive(session: Session, title: string): Promise<void> {
  try {
    const result = await api.sessions.archive(session.id)
    if (!result.ok) terminals.showNotice(t.value.sidebar.archiveFailed(result.failure.message), title)
  } catch (error) {
    reportError('Session archivieren', error)
    terminals.showNotice(t.value.sidebar.archiveFailed(readableError(error).text), title)
  }
}

defineExpose({ focusTree, focusSearch, collapseAll, reveal })
</script>

<template>
  <div class="session-tree-panel">
    <div class="tools">
      <label class="search-field">
        <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="4.7" />
          <path d="m12 12 4 4" />
        </svg>
        <input
          ref="search"
          v-model="query"
          type="search"
          :placeholder="t.sidebar.search"
          :aria-label="t.sidebar.search"
          aria-controls="session-tree"
          :aria-keyshortcuts="api.host.id === 'darwin' ? 'Meta+F' : 'Control+F'"
          autocomplete="off"
          spellcheck="false"
          @keydown="searchKeydown"
        />
        <kbd v-if="!query" aria-hidden="true">{{ api.host.id === 'darwin' ? 'Cmd+F' : 'Ctrl+F' }}</kbd>
      </label>
    </div>
    <div ref="scroller" class="scroller" @scroll="hideTip">
      <p v-if="failedId" id="session-tree-error" class="visually-hidden" role="alert">{{ t.sidebar.cannotOpen }} {{ t.sidebar.retryHint }}</p>
      <ul
        v-if="rows.length"
        id="session-tree"
        ref="tree"
        role="tree"
        :aria-label="t.sidebar.sessions"
        @keydown="navigate"
        @mouseleave="hideTip"
        @mousedown="hideTip"
      >
        <template v-for="row in rows" :key="row.node.key">
          <li
            :id="rowId(row.node.key)"
            role="treeitem"
            class="row"
            :class="[
              `kind-${row.node.kind}`,
              row.node.kind === 'session' && statusClass(row.node.session.status),
              { current: row.node.key === currentKey, hit: row.node.kind === 'session' && row.node.hit }
            ]"
            :tabindex="row.node.key === activeKey ? 0 : -1"
            :aria-level="row.depth + 1"
            :aria-setsize="row.siblings"
            :aria-posinset="row.position"
            :aria-expanded="row.expanded"
            :aria-current="row.node.key === currentKey ? 'true' : undefined"
            :aria-label="labelOf(row)"
            :aria-describedby="describedBy(row)"
            :data-key="row.node.key"
            :style="{ '--depth': row.depth }"
            @click="clicked(row, $event)"
            @contextmenu.prevent="showMenu(row, $event.clientX, $event.clientY)"
            @mouseenter="scheduleTip(row, $event.currentTarget as HTMLElement)"
            @focus="focusedRow(row, $event)"
            @blur="hideTip"
          >
            <span class="chevron" aria-hidden="true">
              <svg v-if="row.expanded !== undefined" class="icon" viewBox="0 0 20 20">
                <path :d="row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'" />
              </svg>
            </span>
            <span class="title">
              <template v-if="row.node.kind === 'session'">
                <template v-for="(part, i) in parts(row.node.title)" :key="i"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
              </template>
              <template v-else-if="row.node.kind === 'ticket'">
                <template v-if="row.node.featureTitle">{{ row.node.featureTitle }} › </template>
                <span class="number">{{ row.node.ticket.number }}</span>
                {{ ' ' }}<span class="ticket-title" @click="ticketClicked(row, $event)"><template v-for="(part, i) in parts(row.node.ticket.title)" :key="i"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
              </template>
              <template v-else-if="row.node.kind === 'fold'">{{ t.sidebar.ended(row.node.children.length) }}</template>
              <template v-else>{{ row.node.title }}</template>
            </span>
            <span v-if="row.node.kind === 'session'" class="dot" aria-hidden="true"></span>
            <span v-else-if="row.node.kind !== 'fold' && row.node.needsYou" class="dot status-needs-you" aria-hidden="true"></span>
          </li>
          <!-- Nur für die Maus: Vorleser hören den Grund über `aria-describedby`, Enter auf der Zeile versucht es erneut. -->
          <li v-if="row.node.kind === 'session' && failedId === row.node.session.id" role="none" aria-hidden="true" class="row-error">
            <span>{{ t.sidebar.cannotOpen }}</span>
            <button type="button" class="button quiet" tabindex="-1" @click="retry(row.node.session.id)">{{ t.sidebar.retry }}</button>
          </li>
        </template>
      </ul>
      <div v-else-if="searching" class="empty">
        <p>{{ t.sidebar.noMatch(query.trim()) }}</p>
        <button type="button" class="button quiet" @click="clearSearch">{{ t.sidebar.clearSearch }}</button>
      </div>
      <div v-else-if="store.failure" class="empty" role="alert">
        <p>{{ store.failure.text }}</p>
      </div>
      <div v-else-if="store.sessions" class="empty">
        <p>{{ t.sidebar.empty }}</p>
        <button type="button" class="button quiet" @click="emit('new-session')">
          <AppIcon name="plus" /> {{ t.sidebar.newSession }}
        </button>
      </div>
    </div>
    <div
      v-if="tip"
      id="session-tree-tip"
      class="tip"
      role="tooltip"
      :style="{ top: `${tip.top}px`, left: `${tip.left}px` }"
    >
      <strong>{{ tip.title }}</strong>
      <span :class="statusClass(tip.session.status)" class="status-word">{{ statusWord(tip.session.status) }}</span>
      <template v-if="tip.session.subagents?.length"> · {{ t.sidebar.subagents(tip.session.subagents.length) }}</template>
      <span v-if="tip.session.lastMessage" class="last">„{{ tip.session.lastMessage }}“</span>
      <span class="hint">{{ t.sidebar.tipHint }}</span>
    </div>
    <TreeMenu v-if="menu" :key="menu.key" :items="menu.items" :x="menu.x" :y="menu.y" :label="menu.label" @close="closeMenu" />
  </div>
</template>

<style scoped>
.session-tree-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.tools {
  flex-shrink: 0;
  padding: 0 12px 12px;
}

.search-field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 35px;
  padding: 0 8px;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: text;
}

.search-field:hover {
  border-color: var(--line-hover);
}

.search-field:focus-within {
  border-color: var(--line-accent);
}

.search-field input {
  flex: 1;
  min-width: 0;
  padding: 0;
  color: var(--text);
  background: transparent;
  border: 0;
  outline: none;
  font: inherit;
}

.search-field input::placeholder {
  color: var(--muted);
}

.search-field kbd {
  flex: none;
  padding: 1px 5px;
  color: var(--muted);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  font: var(--text-s)/1.5 var(--sans);
}

.icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

ul {
  margin: 0;
  padding: 0 8px 8px;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 8px 0 min(calc(4px + var(--depth) * 13px), 56%);
  overflow: hidden;
  color: var(--text);
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}

.row:hover {
  background: var(--hover);
}

.row.current {
  background: var(--selected);
}

.row:focus {
  outline: none;
}

.row:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.chevron {
  display: grid;
  place-items: center;
  flex: none;
  width: 12px;
  color: var(--hidden);
}

.chevron .icon {
  width: 12px;
  height: 12px;
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kind-feature,
.kind-loose,
.kind-ticket {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.number {
  color: var(--hidden);
  font-family: var(--mono);
  font-weight: 400;
}

.ticket-title:hover {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.kind-fold {
  color: var(--hidden);
  font-size: var(--text-s);
}

.status-ended .title {
  color: var(--hidden);
}

.dot {
  flex: none;
  width: 7px;
  height: 7px;
  background: var(--status-color, var(--muted));
  border-radius: var(--radius-round);
}

.status-ended .dot {
  background: var(--hidden);
}

mark {
  color: var(--accent);
  background: var(--accent-bg);
  border-radius: 2px;
}

.row-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 0 4px;
  padding: 4px 8px;
  color: var(--red);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
}

.row-error span {
  flex: 1;
  min-width: 0;
}

.row-error .button {
  flex: none;
  min-height: 26px;
  padding: 2px 8px;
  color: var(--text);
  font-size: var(--text-s);
}

.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding: 6px 16px;
  color: var(--muted);
}

.empty p {
  margin: 0;
}

.tip {
  position: fixed;
  z-index: 55;
  display: grid;
  gap: 2px;
  max-width: 320px;
  padding: 8px 10px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  font-size: var(--text-s);
  pointer-events: none;
}

.tip strong {
  color: var(--text);
  font-weight: 600;
}

.tip .last {
  margin-top: 4px;
  color: var(--text);
}

.tip .hint {
  margin-top: 4px;
}

@media (forced-colors: active) {
  .dot {
    border: 1px solid CanvasText;
  }

  .row:focus-visible {
    outline-color: Highlight;
  }
}
</style>
