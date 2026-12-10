<script setup lang="ts">
/**
 * Eine Zeile im Session-Baum (sessions/42): Pfeil, Titel und Status-Punkt;
 * eine Shell trägt statt des Punkts vorn das Terminal-Zeichen (terminal/45).
 * Name, Beschreibung und Ereignisse gibt SessionTree.vue an das `<li>` weiter;
 * hier nur, was die Zeile selbst ausmacht. Ein Klick auf den Titel eines
 * Tickets öffnet das Ticket statt die Zeile auf- oder zuzuklappen.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import type { TreeNode, TreeRow } from '../../sessions/session-tree'
import { statusClass } from '../../sessions/status'
import MarkedText from './MarkedText.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  row: TreeRow<Session>
  query: string
  /** Trägt den wandernden Tabindex. */
  active: boolean
  current: boolean
  /** Die Session steht schon in einem Feld (app-rahmen/39): ausgegraut, nicht ziehbar, ein Klick macht ihr Feld aktiv. */
  inField?: boolean
}>()
const emit = defineEmits<{ 'open-ticket': [path: string] }>()

const t = useMessages()

/** Die Klasse je Art der Zeile, ausgeschrieben: So findet die Prüfung der Stile (fallow) jede. */
const KIND_CLASS = {
  session: 'kind-session',
  fold: 'kind-fold',
  ticket: 'kind-ticket',
  shell: 'kind-shell',
  feature: 'kind-feature',
  loose: 'kind-loose',
  hosted: 'kind-hosted',
  terminals: 'kind-terminals'
} as const satisfies Record<TreeNode['kind'], string>

const node = computed(() => props.row.node)
/** Eine beendete Session oder Shell: Titel und Punkt treten zurück. */
const ended = computed(
  () =>
    (node.value.kind === 'session' && node.value.session.status === 'ended') ||
    (node.value.kind === 'shell' && node.value.shell.ended)
)
const kindClass = computed(() => [
  KIND_CLASS[node.value.kind],
  node.value.kind === 'session' && statusClass(node.value.session.status),
  { current: props.current, 'in-field': props.inField, 'entry-ended': ended.value }
])
const chevronPath = computed(() => (props.row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'))
/** Überschriften mit „braucht dich“ darunter zeigen den Punkt; Sessions immer ihren eigenen, Shells keinen. */
const dotClass = computed(() => {
  const shown = node.value
  if (shown.kind === 'session') return 'dot status-dot'
  if (shown.kind === 'fold' || shown.kind === 'shell' || !shown.needsYou) return undefined
  return 'dot status-dot status-needs-you'
})
/** Sessions und Shells zeigen ihren Titel mit dem Gesuchten markiert und „im Feld“. */
const entryTitle = computed(() =>
  node.value.kind === 'session' || node.value.kind === 'shell' ? node.value.title : undefined
)

/** Der volle Text einer Überschrift, als Tooltip, falls sie gekürzt ist. Sessions haben ihren eigenen. */
function headingTitle(node: TreeNode<Session>): string | undefined {
  if (node.kind === 'ticket') {
    const text = `${node.ticket.number} ${node.ticket.title}`
    return node.featureTitle ? `${node.featureTitle} › ${text}` : text
  }
  return node.kind === 'feature' || node.kind === 'loose' || node.kind === 'hosted' || node.kind === 'terminals'
    ? node.title
    : undefined
}

function ticketClicked(event: MouseEvent): void {
  if (node.value.kind !== 'ticket') return
  event.stopPropagation()
  emit('open-ticket', node.value.ticket.path)
}
</script>

<template>
  <li
    role="treeitem"
    class="row"
    :class="kindClass"
    :tabindex="active ? 0 : -1"
    :aria-level="row.depth + 1"
    :aria-setsize="row.siblings"
    :aria-posinset="row.position"
    :aria-expanded="row.expanded"
    :aria-current="current ? 'true' : undefined"
    :aria-disabled="inField || undefined"
    :data-key="node.key"
    :style="{ '--depth': row.depth }"
  >
    <span class="chevron" aria-hidden="true">
      <svg v-if="row.expanded !== undefined" class="icon" viewBox="0 0 20 20">
        <path :d="chevronPath" />
      </svg>
    </span>
    <AppIcon v-if="node.kind === 'shell'" name="terminal" class="shell-icon" />
    <span class="title" :title="headingTitle(node)">
      <template v-if="entryTitle !== undefined">
        <MarkedText :text="entryTitle" :query="query" />
        <span v-if="inField" class="in-field-label"> · {{ t.sidebar.inField }}</span>
      </template>
      <template v-else-if="node.kind === 'ticket'">
        <template v-if="node.featureTitle">{{ node.featureTitle }} › </template>
        <span class="number">{{ node.ticket.number }}</span>
        {{ ' '
        }}<span class="ticket-title" @click="ticketClicked"
          ><MarkedText :text="node.ticket.title" :query="query"
        /></span>
      </template>
      <template v-else-if="node.kind === 'fold'">{{ t.sidebar.ended(node.children.length) }}</template>
      <template v-else>{{ node.title }}</template>
    </span>
    <span v-if="dotClass" :class="dotClass" aria-hidden="true"></span>
  </li>
</template>

<style scoped>
/* Die Zeile wie im Explorer: gemeinsame Regel in styles/components.css. Hier nur die feste Höhe. */
.row {
  height: 30px;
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
  flex: none;
  width: 12px;
  height: 12px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kind-feature,
.kind-loose,
.kind-hosted,
.kind-terminals,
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

.row.in-field {
  color: var(--muted);
  cursor: default;
}

.row.in-field:hover {
  background: none;
}

.row.in-field.current {
  background: var(--selected);
}

.in-field .dot {
  opacity: 0.6;
}

.in-field-label {
  color: var(--hidden);
  white-space: nowrap;
}

.entry-ended .title {
  color: var(--hidden);
}

.shell-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--hidden);
}

.entry-ended .dot {
  background: var(--hidden);
}

@media (forced-colors: active) {
  /* Der Punkt ist das einzige sichtbare Zeichen des Status: Er behält seine Farbe. */
  .dot {
    forced-color-adjust: none;
  }

  .row.current {
    outline: 1px solid Highlight;
    outline-offset: -1px;
  }

  .row:focus-visible {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
}
</style>
