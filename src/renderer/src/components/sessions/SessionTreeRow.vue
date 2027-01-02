<script setup lang="ts">
/**
 * Eine Zeile im Session-Baum (sessions/42): Pfeil, Titel und Status-Punkt;
 * eine Shell trägt statt des Punkts vorn das Terminal-Zeichen (terminal/45).
 * Name, Beschreibung und Ereignisse gibt SessionTree.vue an das `<li>` weiter;
 * hier nur, was die Zeile selbst ausmacht. Ein Klick auf den Titel eines
 * Tickets öffnet das Ticket statt die Zeile auf- oder zuzuklappen.
 *
 * Ohne Gruppierung (app-rahmen/73) steht eine Session oben ohne leere Pfeilspalte auf der
 * Linie bei 16 px, und hinter ihrem Titel leise „Feature › Ticketnummer“, nur wenn es ganz
 * in die Zeile passt (`useHintFit`).
 */
import { computed, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useHintFit } from '../../composables/use-hint-fit'
import { useMessages } from '../../composables/use-i18n'
import { placeWord } from '../../sessions/session-tree-labels'
import type { TreeNode, TreeRow } from '../../sessions/session-tree'
import { collapsedSessionActivity } from '../../sessions/tree-activity'
import { starterWord, statusClass, sessionStatusWord } from '../../sessions/status'
import { providerOf } from '../../sessions/session-identity'
import AppIcon from '../ui/AppIcon.vue'
import ProviderBadge from './ProviderBadge.vue'
import SessionTreeChevron from './SessionTreeChevron.vue'
import SessionTreeLabel from './SessionTreeLabel.vue'

const props = defineProps<{
  row: TreeRow<Session>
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
const providerId = computed(() => {
  const row = node.value
  const agent = row.kind === 'shell' ? row.shell.agent : undefined
  const item = row.kind === 'session' ? row.session : agent ? { providerId: agent } : undefined
  return item ? providerOf(item) : undefined
})
const statusWord = computed(() => {
  const row = node.value
  if (row.kind === 'session' && row.session.unclear) return t.value.status.unclearSession
  if (row.kind === 'session') return sessionStatusWord(row.session.status) || t.value.providerSettings.unknown
  if (row.kind !== 'shell' || !providerId.value) return ''
  return row.shell.ended ? t.value.environment.shell.ended : t.value.environment.shell.agentOpen
})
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
/** Der Pfeil zeigt auf- oder zugeklappt; eine Zeile ohne Kinder hat keinen. */
const chevronPath = computed(() => {
  if (props.row.expanded === undefined) return undefined
  return props.row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'
})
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

/**
 * Leise hinter dem Titel einer Session oder Shell: „im Feld“, „Worktree entfernt“ (Q18)
 * und „automatisch“ (always-on-agents/06, Q17), was davon zutrifft.
 */
const sessionSuffix = computed(() => {
  const shown = node.value
  const session = shown.kind === 'session' ? shown.session : undefined
  const removed = session?.worktreeRemoved ? t.value.environment.worktree.removed : ''
  const automatic = session ? starterWord(session, t.value.status) : ''
  const agent = session?.kind === 'native' ? t.value.sessionDialogs.newSession.native.native : ''
  return [agent, props.inField ? t.value.sidebar.inField : '', removed, automatic].filter(Boolean).join(' · ')
})

/** Ohne Gruppierung: wo die Session gruppiert hinge („Feature › 12“). */
const whereText = computed(() => (node.value.kind === 'session' ? placeWord(node.value.where, t.value) : ''))
/** Eine Session ohne Zeile darüber braucht keine Pfeilspalte; das gibt es nur ohne Gruppierung. */
const chevronColumn = computed(() => !(node.value.kind === 'session' && props.row.depth === 0))
useHintFit(useTemplateRef<HTMLElement>('title'), useTemplateRef<HTMLElement>('where'), () => [
  whereText.value,
  sessionSuffix.value,
  entryTitle.value
])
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
    <SessionTreeChevron v-if="chevronColumn" :path="chevronPath" />
    <AppIcon v-if="node.kind === 'shell'" name="terminal" class="shell-icon small" />
    <ProviderBadge v-if="providerId" :provider-id="providerId" compact />
    <span ref="title" class="title">
      <template v-if="entryTitle !== undefined"
        >{{ entryTitle }}<span v-if="whereText" ref="where" class="in-field-label where-hint"> · {{ whereText }}</span
        ><span v-if="sessionSuffix" class="in-field-label"> · {{ sessionSuffix }}</span></template
      >
      <SessionTreeLabel v-else :node="node" @open-ticket="emit('open-ticket', $event)" />
    </span>
    <span v-if="busy" class="busy-label"><span class="spinner small" aria-hidden="true"></span>{{ busy }}</span>
    <span v-else-if="statusWord" class="row-status">{{ statusWord }}</span>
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
.row-status {
  font-size: var(--text-s);
  color: var(--muted);
  white-space: nowrap;
  flex: none;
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

.kind-fold {
  color: var(--hidden);
  font-size: var(--text-s);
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
