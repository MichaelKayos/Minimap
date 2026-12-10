<script setup lang="ts">
/**
 * Eine Zeile im Session-Baum (sessions/42): Pfeil, Titel und Status-Punkt.
 * Name, Beschreibung und Ereignisse gibt SessionTree.vue an das `<li>` weiter;
 * hier nur, was die Zeile selbst ausmacht. Ein Klick auf den Titel eines
 * Tickets öffnet das Ticket statt die Zeile auf- oder zuzuklappen.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import type { TreeNode, TreeRow } from '../../sessions/session-tree'
import { statusClass } from '../../sessions/status'
import MarkedText from '../explorer/MarkedText.vue'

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

const node = computed(() => props.row.node)
const kindClass = computed(() => [
  `kind-${node.value.kind}`,
  node.value.kind === 'session' && statusClass(node.value.session.status),
  { current: props.current, 'in-field': props.inField }
])
const chevronPath = computed(() => (props.row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'))
/** Überschriften mit „braucht dich“ darunter zeigen den Punkt; Sessions immer ihren eigenen. */
const headingNeedsYou = computed(
  () => node.value.kind !== 'session' && node.value.kind !== 'fold' && node.value.needsYou
)

/** Leise hinter dem Titel einer Session: „im Feld“ oder „Worktree entfernt“ (Q18), oder beides. */
const sessionSuffix = computed(() => {
  if (node.value.kind !== 'session') return ''
  const removed = node.value.session.worktreeRemoved ? t.value.environment.worktree.removed : ''
  return [props.inField ? t.value.sidebar.inField : '', removed].filter(Boolean).join(' · ')
})

/** Der volle Text einer Überschrift, als Tooltip, falls sie gekürzt ist. Sessions haben ihren eigenen. */
function headingTitle(node: TreeNode<Session>): string | undefined {
  if (node.kind === 'ticket') {
    const text = `${node.ticket.number} ${node.ticket.title}`
    return node.featureTitle ? `${node.featureTitle} › ${text}` : text
  }
  return node.kind === 'feature' || node.kind === 'loose' || node.kind === 'hosted' ? node.title : undefined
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
    <span class="title" :title="headingTitle(node)">
      <template v-if="node.kind === 'session'">
        <MarkedText :text="node.title" :query="query" />
        <span v-if="sessionSuffix" class="in-field-label"> · {{ sessionSuffix }}</span>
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
    <span v-if="node.kind === 'session'" class="dot" aria-hidden="true"></span>
    <span v-else-if="headingNeedsYou" class="dot status-needs-you" aria-hidden="true"></span>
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
}
</style>
