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
import { collapsedSessionActivity } from '../../sessions/tree-activity'
import { statusClass } from '../../sessions/status'
import MarkedText from './MarkedText.vue'
import AppIcon from '../ui/AppIcon.vue'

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
const emit = defineEmits<{ 'open-ticket': [path: string]; 'new-terminal': [] }>()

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
  { current: props.current, 'in-field': props.inField, 'entry-ended': ended.value, busy: !!props.busy }
])
/** Der Baum ist eine Tab-Stelle: nur die aktive Zeile ist mit Tab erreichbar. */
const tabindex = computed(() => (props.active ? 0 : -1))
const ariaCurrent = computed(() => (props.current ? 'true' : undefined))
const ariaBusy = computed(() => (props.busy ? 'true' : undefined))
const chevronPath = computed(() => (props.row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'))
/**
 * Sessions zeigen immer ihren Punkt, Shells keinen. Eine Überschrift zeigt ihn nur eingeklappt,
 * wenn darunter eine Session nicht beendet ist: *braucht dich* vor *läuft* vor *frei*. Aufgeklappt
 * stehen die Punkte der Sessions selbst darunter. Er pulsiert nicht: Es pulsiert nur die Session.
 */
const dotClass = computed(() => {
  const shown = node.value
  if (shown.kind === 'session') {
    // Eingeklappt fasst sie ihre Kinder zusammen, wenn darunter Dringenderes steht.
    const rolled = props.row.expanded === false ? collapsedSessionActivity(shown) : undefined
    return rolled && rolled !== shown.session.status
      ? `dot status-dot group-dot ${statusClass(rolled)}`
      : 'dot status-dot'
  }
  if (shown.kind === 'fold' || shown.kind === 'shell' || !shown.activity || props.row.expanded !== false)
    return undefined
  return `dot status-dot group-dot ${statusClass(shown.activity)}`
})
/** Sessions und Shells zeigen ihren Titel mit dem Gesuchten markiert und „im Feld“. */
const entryTitle = computed(() =>
  node.value.kind === 'session' || node.value.kind === 'shell' ? node.value.title : undefined
)

/** Leise hinter dem Titel einer Session oder Shell: „im Feld“ oder „Worktree entfernt“ (Q18), oder beides. */
const sessionSuffix = computed(() => {
  const shown = node.value
  const removed = shown.kind === 'session' && shown.session.worktreeRemoved ? t.value.environment.worktree.removed : ''
  const agent =
    shown.kind === 'session' && shown.session.kind === 'native' ? t.value.sessionDialogs.newSession.native.native : ''
  return [agent, props.inField ? t.value.sidebar.inField : '', removed].filter(Boolean).join(' · ')
})

function ticketClicked(event: MouseEvent): void {
  if (node.value.kind !== 'ticket') return
  event.stopPropagation()
  emit('open-ticket', node.value.ticket.path)
}
</script>

<template>
  <li
    role="treeitem"
    class="row side-row"
    :class="kindClass"
    :tabindex="tabindex"
    :aria-level="row.depth + 1"
    :aria-setsize="row.siblings"
    :aria-posinset="row.position"
    :aria-expanded="row.expanded"
    :aria-current="ariaCurrent"
    :data-key="node.key"
    :aria-busy="ariaBusy"
    :style="{ '--depth': row.depth }"
  >
    <span class="chevron" aria-hidden="true">
      <svg v-if="row.expanded !== undefined" class="icon" viewBox="0 0 20 20">
        <path :d="chevronPath" />
      </svg>
    </span>
    <AppIcon v-if="node.kind === 'shell'" name="terminal" class="shell-icon small" />
    <span class="title">
      <template v-if="entryTitle !== undefined">
        <MarkedText :text="entryTitle" :query="query" />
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
    <span v-if="busy" class="busy-label"><span class="spinner" aria-hidden="true"></span>{{ busy }}</span>
    <span v-if="dotClass" :class="dotClass" aria-hidden="true"></span>
    <button
      v-if="node.kind === 'terminals'"
      type="button"
      class="icon-button add-terminal"
      :aria-label="t.environment.shell.newTerminal"
      :title="t.environment.shell.newTerminal"
      @click.stop="emit('new-terminal')"
    >
      <AppIcon name="plus" />
    </button>
  </li>
</template>

<style scoped>
/* Darstellung der Zeile: gemeinsame Regel in styles/components.css. */
.row {
  height: 30px;
  margin-bottom: 1px;
}

.row.kind-terminals {
  padding-inline-end: var(--sidebar-action-inset);
}

.add-terminal {
  width: 26px;
  height: 26px;
}

.add-terminal:hover:not(:disabled) {
  background: transparent;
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

.entry-ended .title {
  color: var(--hidden);
}

.shell-icon {
  flex: none;
  color: var(--hidden);
}

.entry-ended .dot:not(.group-dot) {
  background: var(--hidden);
}

/* Der Punkt einer Überschrift fasst zusammen und bleibt ruhig; nur die Session selbst atmet. */
.status-dot.group-dot {
  animation: none;
}
</style>
