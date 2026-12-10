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
import MarkedText from './MarkedText.vue'

const props = defineProps<{
  row: TreeRow<Session>
  query: string
  /** Trägt den wandernden Tabindex. */
  active: boolean
  current: boolean
  /**
   * Die Session steht schon in einem Feld (app-rahmen/39): „· im Feld“ hinter dem Titel, nicht ziehbar,
   * ein Klick macht ihr Feld aktiv. Nicht ausgegraut und mit Hover wie jede Zeile, denn sie bleibt klickbar.
   */
  inField?: boolean
  /**
   * Was an der Zeile gerade läuft, als Wort („wird archiviert …“, „wird fortgesetzt …“):
   * steht hinter dem Titel, dazu ein Kreis. Leer, solange nichts läuft.
   */
  busy?: string | undefined
}>()
const emit = defineEmits<{ 'open-ticket': [path: string] }>()

const t = useMessages()

const node = computed(() => props.row.node)
const kindClass = computed(() => [
  `kind-${node.value.kind}`,
  node.value.kind === 'session' && statusClass(node.value.session.status),
  { current: props.current, 'in-field': props.inField, busy: !!props.busy }
])
const chevronPath = computed(() => (props.row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'))
/** Überschriften mit „braucht dich“ darunter zeigen den Punkt; Sessions immer ihren eigenen. */
const headingNeedsYou = computed(
  () => node.value.kind !== 'session' && node.value.kind !== 'fold' && node.value.needsYou
)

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
    :data-key="node.key"
    :aria-busy="busy ? 'true' : undefined"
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
    <span v-if="busy" class="busy-label"><span class="spinner" aria-hidden="true"></span>{{ busy }}</span>
    <span v-if="node.kind === 'session'" class="dot status-dot" aria-hidden="true"></span>
    <span v-else-if="headingNeedsYou" class="dot status-dot status-needs-you" aria-hidden="true"></span>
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

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
}

/* Solange etwas läuft, steht das Wort gleich hinter dem Titel; der Punkt bleibt rechts. */
.row.busy .title {
  flex: 0 1 auto;
}

.busy-label {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  margin-right: auto;
  padding-left: 6px;
  color: var(--hidden);
  font-size: var(--text-s);
  white-space: nowrap;
}

.in-field-label {
  color: var(--hidden);
  white-space: nowrap;
}

.status-ended .title {
  color: var(--hidden);
}

.status-ended .dot {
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
