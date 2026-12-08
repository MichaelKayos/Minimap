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
import { shortcutsFor } from '../shortcuts'
import {
  ancestorKeys,
  firstSession,
  highlight,
  sessionTree,
  typeAheadIndex,
  visibleRows,
  type TreeNode as AnyTreeNode,
  type TreeRow as AnyTreeRow
} from '../session-tree'
import { statusClass, statusWord, titleOf, waitingWord } from '../status'
import { useSessionsStore } from '../stores/sessions'
import { canOpen, stopOption, useTerminalsStore } from '../stores/terminals'
import { useWorkflowStore } from '../stores/workflow'
import AppIcon from './AppIcon.vue'
import TreeMenu, { type MenuItem } from './TreeMenu.vue'

type TreeNode = AnyTreeNode<Session>
type TreeRow = AnyTreeRow<Session>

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

const searchKey = shortcutsFor(api.host).label('F')
const tree = useTemplateRef('tree')
const search = useTemplateRef('search')
/** Der Knopf eines leeren Baums („Neue Session“, „Suche leeren“). */
const emptyAction = useTemplateRef('emptyAction')
const query = ref('')
const searching = computed(() => !!query.value.trim())
const collapsed = ref(new Set<string>())
const openFolds = ref(new Set<string>())
/** Die Zeile mit dem wandernden Tabindex. */
const focusKey = ref<string>()
/** Die Session, die sich zuletzt nicht öffnen ließ: Ihre Zeile zeigt den Grund. */
const failedId = ref<string>()
/** Zählt die Fehlschläge, damit Vorleser auch einen wiederholten melden. */
const failures = ref(0)

const nodes = computed(() => sessionTree<Session>({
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

function sessionLabel(session: Session, title: string): string {
  const words = t.value.sidebar
  const count = session.subagents?.length ?? 0
  return [title, statusWord(session.status), waitingWord(session), count ? words.subagents(count) : ''].filter(Boolean).join(', ')
}

function labelOf(row: TreeRow): string {
  const { node } = row
  const words = t.value.sidebar
  if (node.kind === 'session') return sessionLabel(node.session, node.title)
  if (node.kind === 'fold') return words.endedLabel(node.children.length)
  const waiting = countNeeds(node)
  const needs = waiting ? `, ${words.needsYou(waiting)}` : ''
  if (node.kind === 'ticket') {
    const prefix = node.featureTitle ? `${node.featureTitle}, ` : ''
    return `${prefix}${words.ticket(node.ticket.number, node.ticket.title)}${needs}`
  }
  return `${node.title}${needs}`
}

function countNeeds(node: TreeNode): number {
  const own = node.kind === 'session' && node.session.status === 'needs-you' ? 1 : 0
  return own + node.children.reduce((sum, child) => sum + countNeeds(child), 0)
}

/** Der volle Text einer Überschrift, als Tooltip, falls sie gekürzt ist. Sessions haben ihren eigenen. */
function headingTitle(node: TreeNode): string | undefined {
  if (node.kind === 'ticket') {
    const text = `${node.ticket.number} ${node.ticket.title}`
    return node.featureTitle ? `${node.featureTitle} › ${text}` : text
  }
  return node.kind === 'feature' || node.kind === 'loose' ? node.title : undefined
}

/** Ein Text in Teilen, das Gesuchte markiert. */
const parts = (text: string): ReturnType<typeof highlight> => highlight(text, query.value)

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
  if (row.node.kind === 'session' && !onChevron) openSession(row.node.session)
  else toggle(row)
}

function ticketClicked(row: TreeRow, event: MouseEvent): void {
  if (row.node.kind !== 'ticket') return
  event.stopPropagation()
  emit('open-ticket', row.node.ticket.path)
}

// ---------- Tastatur ----------

/** So lange nach dem letzten Buchstaben gehört der nächste noch zum selben Wort (wie im Explorer). */
const TYPE_AHEAD_MS = 700
let typed = ''
let typedAt = -Infinity

/** Womit eine Zeile sichtbar beginnt; bei Tickets auch Nummer und Titel allein. */
function startsOf(row: TreeRow): string[] {
  const { node } = row
  if (node.kind === 'session') return [node.title]
  if (node.kind === 'ticket') return [node.featureTitle ?? '', node.ticket.number, node.ticket.title].filter(Boolean)
  if (node.kind === 'fold') return [t.value.sidebar.ended(node.children.length)]
  return [node.title]
}

function typeAhead(key: string, index: number): void {
  const now = performance.now()
  typed = (now - typedAt > TYPE_AHEAD_MS ? '' : typed) + key.toLocaleLowerCase()
  typedAt = now
  const found = typeAheadIndex(rows.value.map(startsOf), typed, index)
  if (found !== undefined) focusRow(rows.value[found]!.node.key)
}

const typing = (): boolean => typed !== '' && performance.now() - typedAt <= TYPE_AHEAD_MS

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
  hideTip()
  if (!row || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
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
  } else if (key === ' ') {
    // Mitten im Tippen gehört das Leerzeichen zum Titel; sonst rollt es nicht die Leiste.
    event.preventDefault()
    if (typing()) typeAhead(key, index)
  } else if ([...key].length === 1) {
    event.preventDefault()
    typeAhead(key, index)
  }
}

/** In den Baum; ist er leer, auf seinen Knopf, sonst ins Suchfeld. */
function focusTree(): void {
  const key = activeKey.value
  if (key) focusRow(key)
  else if (emptyAction.value) emptyAction.value.focus()
  else focusSearch()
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
    if (first) openSession(first.session)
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
 * Fokus, Zugeklapptes, offenes Menü und Tooltip und der Fehler ihrer Zeile ziehen mit um.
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
  if (renamed.size) {
    collapsed.value = carry(collapsed.value) ?? collapsed.value
    openFolds.value = carry(openFolds.value) ?? openFolds.value
    if (focusKey.value) focusKey.value = moved(focusKey.value)
    if (failedId.value) failedId.value = moved(`s:${failedId.value}`).slice(2)
    if (menu.value) menu.value = { ...menu.value, key: moved(menu.value.key) }
    if (tip.value) tip.value = { ...tip.value, key: moved(tip.value.key) }
  }
  // Ist die Session weg oder lässt sie sich inzwischen öffnen, gilt ihr Fehler nicht mehr.
  const failed = failedId.value && sessions?.find(({ id }) => id === failedId.value)
  if (failedId.value && (!failed || canOpen(failed))) failedId.value = undefined
})

// ---------- Tooltip ----------

/** Nur die Stelle; was der Tooltip zeigt, kommt live aus der Zeile. */
const tip = ref<{ key: string; top: number; left: number }>()
const tipBox = useTemplateRef('tipBox')
const tipNode = computed(() => {
  const node = rowOf(tip.value?.key)?.node
  return node?.kind === 'session' ? node : undefined
})
let tipTimer: ReturnType<typeof setTimeout> | undefined
const TIP_DELAY_MS = 500
/** Abstand des Tooltips zur Zeile und zum Fensterrand. */
const TIP_GAP = 8

// Fällt die Zeile weg (archiviert, gefiltert), geht ihr Tooltip mit.
watch(tipNode, (node) => {
  if (tip.value && !node) hideTip()
})

function scheduleTip(row: TreeRow, element: HTMLElement | null): void {
  clearTimeout(tipTimer)
  if (tip.value?.key !== row.node.key) tip.value = undefined
  if (row.node.kind !== 'session' || !element || menu.value) return
  const key = row.node.key
  tipTimer = setTimeout(() => {
    // Nur, wenn die Zeile noch da ist und Maus oder Fokus noch auf ihr stehen.
    if (!element.isConnected || !(element.matches(':hover') || element === document.activeElement)) return
    const box = element.getBoundingClientRect()
    const left = Math.min(box.right + TIP_GAP, window.innerWidth - 330)
    tip.value = { key, top: box.top, left: Math.max(TIP_GAP, left) }
    void nextTick(keepTipOnScreen)
  }, TIP_DELAY_MS)
}

/** Nahe am unteren Rand rückt der Tooltip nach oben, statt abgeschnitten zu werden. */
function keepTipOnScreen(): void {
  const height = tipBox.value?.offsetHeight
  if (!tip.value || !height) return
  const top = Math.max(TIP_GAP, Math.min(tip.value.top, window.innerHeight - height - TIP_GAP))
  if (top !== tip.value.top) tip.value = { ...tip.value, top }
}

/** Rollen schließt einen sichtbaren Tooltip; ein wartender bleibt (Fokus mit Pfeiltasten rollt mit). */
function scrolled(): void {
  if (tip.value) hideTip()
}

function describedBy(row: TreeRow): string | undefined {
  const ids = [
    tipNode.value?.key === row.node.key && 'session-tree-tip',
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

/** Wo und für welche Zeile; `id` zählt die Menüs, damit ein neues frisch beginnt. */
const menu = ref<{ id: number; key: string; x: number; y: number }>()
let menuCount = 0
/** Einträge und Name kommen live aus der Zeile, etwa ein gesperrtes „Beenden …“ oder „Aufklappen“. */
const menuView = computed(() => {
  const row = rowOf(menu.value?.key)
  if (!row) return undefined
  const session = sessionOf(row.node)
  const title = row.node.kind === 'session' ? row.node.title : labelOf(row)
  return {
    label: t.value.sidebar.menuLabel(title),
    items: session ? sessionItems(session, title) : headingItems(row)
  }
})

// Fällt die Zeile weg (archiviert, umgezogen), schließt ihr Menü; der Fokus bleibt im Baum.
watch(menuView, (view) => {
  if (menu.value && !view) closeMenu(true)
})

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
  menu.value = { id: ++menuCount, key: row.node.key, x, y }
}

function openMenuFromKeyboard(event: KeyboardEvent, row: TreeRow): void {
  event.preventDefault()
  const box = rowElement(row.node.key)?.getBoundingClientRect()
  showMenu(row, (box?.left ?? 0) + 24, box?.bottom ?? 0)
}

function closeMenu(restoreFocus: boolean): void {
  const key = menu.value?.key
  menu.value = undefined
  if (!restoreFocus) return
  if (rowOf(key)) focusRow(key)
  // Ist die Zeile weg, dorthin, wo Strg+Umschalt+S den Fokus hinsetzt, sobald der Baum neu steht.
  else void nextTick(focusTree)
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
        <kbd v-if="!query" aria-hidden="true">{{ searchKey }}</kbd>
      </label>
    </div>
    <div class="scroller" @scroll="scrolled">
      <p v-if="failedId" id="session-tree-error" :key="failures" class="visually-hidden" role="alert">{{ t.sidebar.cannotOpen }} {{ t.sidebar.retryHint }}</p>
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
            role="treeitem"
            class="row"
            :class="[
              `kind-${row.node.kind}`,
              row.node.kind === 'session' && statusClass(row.node.session.status),
              { current: row.node.key === currentKey }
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
            <span class="title" :title="headingTitle(row.node)">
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
      <!-- Ein Fehler beim Laden zählt vor der Suche: Sonst hieße er „Keine Session passt“. -->
      <div v-else-if="store.failure" class="empty" role="alert">
        <p>{{ store.failure.text }}</p>
      </div>
      <div v-else-if="searching" class="empty">
        <p>{{ t.sidebar.noMatch(query.trim()) }}</p>
        <button ref="emptyAction" type="button" class="button quiet" @click="clearSearch">{{ t.sidebar.clearSearch }}</button>
      </div>
      <div v-else-if="store.sessions" class="empty">
        <p>{{ t.sidebar.empty }}</p>
        <button ref="emptyAction" type="button" class="button quiet" @click="emit('new-session')">
          <AppIcon name="plus" /> {{ t.sidebar.newSession }}
        </button>
      </div>
    </div>
    <div
      v-if="tip && tipNode"
      id="session-tree-tip"
      ref="tipBox"
      class="tip"
      role="tooltip"
      :style="{ top: `${tip.top}px`, left: `${tip.left}px` }"
    >
      <strong>{{ tipNode.title }}</strong>
      <span>
        <span :class="statusClass(tipNode.session.status)" class="status-word">{{ statusWord(tipNode.session.status) }}</span>
        <template v-if="waitingWord(tipNode.session)"> · {{ waitingWord(tipNode.session) }}</template>
        <template v-if="tipNode.session.subagents?.length"> · {{ t.sidebar.subagents(tipNode.session.subagents.length) }}</template>
      </span>
      <span v-if="tipNode.session.lastMessage" class="last">„{{ tipNode.session.lastMessage }}“</span>
      <span class="hint">{{ t.sidebar.tipHint }}</span>
    </div>
    <TreeMenu
      v-if="menu && menuView"
      :key="menu.id"
      :items="menuView.items"
      :x="menu.x"
      :y="menu.y"
      :label="menuView.label"
      @close="closeMenu"
    />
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
  /* Wie im Explorer: Einzug 13px je Ebene, begrenzt, der Pfeil bündig mit dem Suchfeld. */
  padding: 0 7px 0 min(calc(4px + var(--depth) * 13px), 56%);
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
  /* Lange Titel ohne Leerzeichen brechen um, statt herauszuragen. */
  overflow-wrap: anywhere;
  pointer-events: none;
}

.tip strong {
  color: var(--text);
  font-weight: 600;
}

.tip .last {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--text);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.tip .hint {
  margin-top: 4px;
}

@media (forced-colors: active) {
  /* Der Punkt ist das einzige sichtbare Zeichen des Status: Er behält seine Farbe. */
  .dot {
    forced-color-adjust: none;
    border: 1px solid CanvasText;
  }

  .row.current {
    outline: 1px solid Highlight;
    outline-offset: -1px;
  }

  .row:focus-visible {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }

  .search-field:focus-within {
    outline: 2px solid Highlight;
    outline-offset: -1px;
  }

  mark {
    color: MarkText;
    background: Mark;
  }
}
</style>
