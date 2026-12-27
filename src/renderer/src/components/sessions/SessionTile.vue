<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { isSettled, type TileSession } from '../../sessions/raster-tiles'
import { tileWorktree } from '../../sessions/worktree-facts'
import { useMessages } from '../../composables/use-i18n'
import { shortModel } from '../../sessions/model-name'
import { useNewTabClick } from '../../composables/use-new-tab-click'
import { useNow } from '../../composables/use-now'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import { useTileSlot } from '../../composables/use-tile-slot'
import {
  openable,
  pulseDelay,
  startStatusText,
  startTitle,
  tileOriginLine,
  tileSummary,
  tileTerminal
} from '../../sessions/session-facts'
import { runsElsewhere } from '../../../../shared/session'
import { endingStatus, statusClass, sessionStatusTitle } from '../../sessions/status'
import { providerOf } from '../../sessions/session-identity'
import { useAccountsStore } from '../../stores/accounts'
import { useAgentMarksStore } from '../../stores/agent-marks'
import { useTerminalsStore } from '../../stores/terminals'
import { useSessionsStore } from '../../stores/sessions'
import { useNewSessionStore } from '../../stores/new-session'
import { useNoticesStore } from '../../stores/notices'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useViewPanesStore } from '../../stores/view-panes'
import AppIcon from '../ui/AppIcon.vue'
import TicketLink from '../workflow/TicketLink.vue'
import RenameButton from './RenameButton.vue'
import StopButton from './StopButton.vue'
import NativeManagement from './NativeManagement.vue'
import SubagentList from './SubagentList.vue'
import TileSurface from './TileSurface.vue'
import SessionReconnect from './SessionReconnect.vue'
import TileSummary from './TileSummary.vue'
import TileFacts from './TileFacts.vue'
import AccountOff from './AccountOff.vue'
import ProviderBadge from './ProviderBadge.vue'

const props = defineProps<{
  session: TileSession
  /** Eine neue Session, die die Liste noch nicht kennt: Daten aus dem Start (T16). Ohne ID hat sie noch keine. */
  provisional?: boolean
  /** In der Ansicht seines Worktrees steht der Worktree nicht noch einmal auf der Kachel (worktree-management/09, Q28). */
  withoutWorktree?: boolean
}>()
const emit = defineEmits<{
  /** `newTab`: Mod+Klick oder Mittelklick (app-rahmen/92). */
  open: [newTab: boolean]
  /** Die Stelle auf der Kachel für das Terminal der Session, oder `undefined`: keine mehr. */
  slot: [sessionId: Exclude<TileSession['id'], ''>, element: HTMLElement | undefined]
}>()

const terminals = useTerminalsStore()
const marks = useAgentMarksStore()
const inventory = useSessionsStore()
const accounts = useAccountsStore()

const newSessions = useNewSessionStore()

const sessionMenu = useSessionMenuStore()
const viewPanes = useViewPanesStore()
const notices = useNoticesStore()
const t = useMessages()
const newTabClick = useNewTabClick()
/** Die Session steht in der Anordnung hinter dem Raster (app-rahmen/43): Ein Klick führt in ihr Feld. */
const inLayout = computed(() => !!props.session.id && viewPanes.sessionsInArrangement.has(props.session.id))
const sidebar = useRightSidebarStore()
const sidebarDrag = useSidebarDragSource()
const dragSource = computed(() => (props.session.id ? { sessionId: props.session.id } : undefined))
const actionSession = computed(() => {
  const session = props.session
  if (!isSettled(session, props.provisional) || runsElsewhere(session.location)) return undefined
  return session
})
const endButton = computed(() => (actionSession.value?.kind === 'native' ? NativeManagement : StopButton))
const inSidebar = computed(() => sidebar.sessionId === props.session.id)
const now = useNow()

// Neu gesetzt, sobald der Status wechselt.
const pulse = computed(() => pulseDelay(props.session.status, Date.now()))
const terminal = computed(() => tileTerminal(props.session.id, !!props.provisional, terminals))
// Auch die Meldung eines gescheiterten Terminals soll man öffnen können.
const opens = computed(() => props.provisional || openable(props.session, terminals.openIds))

useTileSlot(() => props.session.id, useTemplateRef('slot'), useTemplateRef('tile'), {
  slot: (id, element) => emit('slot', id, element),
  setVisible: (id, visible) => terminals.setTileVisible(id, visible)
})

/** Bis zum Titel der gewünschte Name, bei einer neuen Session sonst „Neue Session“, nie „–“ (L3). */
const titleText = computed(() => startTitle(props.session, terminal.value.build, !!props.provisional))
/** Solange sie beendet wird: „wird beendet …“ mit Kreis statt des Statusworts. */
const ending = computed(() => endingStatus(notices.stopPhaseOf(props.session.id)))
const statusText = computed(
  () =>
    ending.value?.text ??
    (startStatusText(props.session.status, terminal.value.build, terminal.value) ||
      inventory.statusFallback(props.session.id))
)
/** Das Model kurz (`model-name.ts`); der Tooltip nennt es ganz. */
const modelText = computed(() => shortModel(props.session.model))
/** Ohne Terminal-Fläche: wo die Session läuft oder ihre letzten Nachrichten. */
const summary = computed(() => tileSummary(props.session))
/** Die startende Kachel hat noch keine letzte Aktivität. */
const lastActivity = computed(() => (props.provisional ? undefined : props.session.lastActivity))
/** Ob die Session schon steht, in der rechten Seitenleiste oder in der Anordnung; und das Wort dafür. */
const placed = computed(() => inLayout.value || inSidebar.value)
const placedText = computed(() =>
  inSidebar.value ? t.value.sidebar.inRightSidebar : t.value.environment.view.inLayout
)
/** Die Herkunft; fehlt, wenn sich nichts sagen lässt (sessions/40). */
const origin = computed(() => tileOriginLine(props.session, !!props.provisional))
/** Nur der Name des Worktrees, direkt nach dem Status (Q27), oder „Worktree entfernt“; leer im Hauptordner und ohne Git. */
const worktree = computed(() => (props.withoutWorktree ? '' : tileWorktree(props.session)))

const pulseStyle = computed(() => (pulse.value ? { '--pulse-delay': pulse.value } : undefined))
const openLabel = computed(() =>
  titleText.value ? t.value.environment.tile.openNamed(titleText.value) : t.value.environment.tile.open
)
/** Der Satz aus dem Glossar, bei *braucht dich* dazu der Grund. */
const statusTitle = computed(
  () => ending.value?.title ?? sessionStatusTitle(props.session) ?? t.value.environment.tile.status
)

function showMenu(): void {
  if (isSettled(props.session, props.provisional)) sessionMenu.showMenu(props.session)
}

/** Mod+Klick und Mittelklick öffnen in einem neuen Tab (app-rahmen/92). */
function open(event?: MouseEvent): void {
  if (opens.value) emit('open', !!event && newTabClick(event))
}

function onAuxclick(event: MouseEvent): void {
  if (event.button !== 1) return
  event.preventDefault()
  open(event)
}

/** Neue Session: der Start noch einmal; sonst das Terminal neu anhängen. */
function retry(): void {
  if (props.session.id) terminals.retryAttach(props.session.id)
  else void newSessions.retryNewSession()
}
</script>

<template>
  <article
    ref="tile"
    class="tile session"
    :data-agent-mark="marks.session(session.id || undefined)"
    :class="[
      statusClass(session.status),
      { openable: opens, 'has-live': terminal.hasTerminal, 'starting-tile': provisional, failed: terminal.failed }
    ]"
    :style="pulseStyle"
    @click="open($event)"
    @auxclick="onAuxclick"
    @contextmenu.prevent="showMenu"
  >
    <div class="heading">
      <h2 class="title" :title="titleText">
        <button
          v-if="opens"
          type="button"
          class="open-session"
          :aria-label="openLabel"
          v-bind="sidebarDrag.bind(dragSource)"
          @click.stop="open($event)"
        >
          <span>{{ titleText }}</span>
        </button>
        <span v-else>{{ titleText }}</span>
      </h2>
      <!-- Läuft sie außerhalb der App, bedient man sie dort: kein ✎, kein ■. -->
      <div v-if="actionSession" class="heading-actions">
        <RenameButton :session="actionSession" />
        <component :is="endButton" :session="actionSession" />
      </div>
    </div>
    <TileFacts
      :status="statusText"
      :status-title="statusTitle"
      :busy="!!ending"
      :worktree="worktree"
      :model="session.model"
      :model-text="modelText"
      :last-activity="lastActivity"
      :now="now"
    />
    <!-- Die letzte Nachricht steht immer hier, über der Fläche, mit und ohne Terminal (app-rahmen/21, F1). -->
    <p class="message" :title="session.lastMessage">{{ session.lastMessage }}</p>
    <!-- Hierher zieht das Live-Terminal der Session. Darüber, bis das Bild steht: Schritt oder Fehler. -->
    <div v-if="terminal.hasSurface" ref="slot" class="live">
      <SessionReconnect v-if="terminal.build?.restartBlocked" @retry="retry" />
      <TileSurface
        v-else-if="terminal.surface"
        :text="terminal.surface.text"
        :retry="terminal.surface.retry"
        @retry="retry"
      />
    </div>
    <TileSummary v-else :summary="summary" />
    <footer class="tile-meta">
      <ProviderBadge v-if="!provisional" :provider-id="providerOf(session)" :account="accounts.nameOf(session)" />
      <AccountOff :session="session" />
      <p v-if="origin" class="location" :title="origin.title">
        <AppIcon v-if="origin.icon" :name="origin.icon" />
        {{ origin.text }}
      </p>
      <!-- Die Subagents vor dem Ticket: „Verknüpfen“ steht so immer ganz rechts. -->
      <SubagentList :subagents="session.subagents" compact />
      <p class="in-layout" :hidden="!placed">
        {{ placedText }}
      </p>
      <TicketLink v-if="isSettled(session, provisional)" :session-id="session.id" :status="session.status" />
    </footer>
  </article>
</template>

<style scoped>
/* Rahmen, Kopf, Fläche und Fußzeile wie jede Kachel: `.tile` in styles/components.css. */
/*
 * Im Feld steht unter dem Terminal einer Session ihre Fußzeile (SessionFooter.vue): Die Vorschau
 * rechnet sie mit, damit Kachel und Feld gleich viele Zeilen zeigen. Eine Shell hat keine.
 */
.session {
  --terminal-footer-height: var(--session-footer-height);
}

.session.status-needs-you {
  --frame: var(--amber-line-strong);
  background: var(--amber-bg);
}

.session.status-running {
  --frame: var(--frame-blue);
}

.session.status-free {
  --frame: var(--frame-green);
}

.session.status-needs-you::after {
  position: absolute;
  inset: 0;
  border: 1px solid var(--status-color);
  border-radius: var(--radius-l);
  opacity: 0;
  pointer-events: none;
  content: '';
  animation: status-frame-pulse 2.8s ease-in-out infinite;
  /* Alle Kacheln im selben Takt (PULSE_MS im Skript). */
  animation-delay: var(--pulse-delay, 0ms);
  animation-play-state: var(--status-motion, running);
}

/* Nur Deckkraft ändern, damit Chromium nicht das Terminal in der Kachel neu zeichnet. */
@keyframes status-frame-pulse {
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .session.status-needs-you::after {
    animation: none;
  }
}

.title,
.message,
.location {
  margin: 0;
  overflow-wrap: anywhere;
}

.title span,
.message {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
}

.heading-actions {
  display: flex;
  gap: 2px;
}

/*
 * Gesperrte ✎ und ■ sind ein Angebot, kein Zustand: wie „Verknüpfen“ erst unter
 * der Maus oder mit dem Fokus, damit Kacheln ohne Terminal ruhig bleiben (F11).
 * Der Grund steht im Tooltip.
 */
/* `.session` und `.button` davor: stärker als die Regel in RenameButton und StopButton. */
.session .heading-actions :deep(.button[aria-disabled='true']) {
  opacity: 0;
}

.session:hover .heading-actions :deep(.button[aria-disabled='true']),
.session:focus-within .heading-actions :deep(.button[aria-disabled='true']) {
  opacity: 0.48;
}

@media (hover: none) {
  .session .heading-actions :deep(.button[aria-disabled='true']) {
    opacity: 0.48;
  }
}

/* Eine Zeile: So stehen Statuszeile und Fläche aller Kacheln einer Rasterzeile gleich hoch (F2). */
.title span {
  -webkit-line-clamp: 1;
}

.message {
  flex-shrink: 0;
  /* Auch ohne Nachricht eine Zeile: Die Fläche darunter beginnt auf jeder Kachel gleich hoch (L3). */
  min-height: 1lh;
  font-size: var(--text-s);
  -webkit-line-clamp: 2;
}

/* Mit Terminal eine Zeile, damit die Terminal-Fläche gleich groß bleibt (L3). */
.has-live .message {
  -webkit-line-clamp: 1;
}

/* Wartet die Session auf dich, ist die Frage eine Terminalzeile wert (Q2). */
.has-live.status-needs-you .message {
  -webkit-line-clamp: 2;
}

.starting-tile {
  cursor: pointer;
}

/* Der zusätzliche Chip bleibt in derselben Fußzeile. */
.tile-meta:has(.review-chip) {
  gap: 5px;
}
.tile-meta:has(.review-chip) .location {
  min-width: 0;
  flex-shrink: 1;
  overflow: hidden;
  white-space: nowrap;
}

/* Mit Kontoname gibt zuerst die Herkunft nach (ihr Tooltip nennt sie ganz), damit Subagents und Ticket stehen bleiben. */
.tile-meta:has(.provider-badge.named) .location {
  min-width: 13px;
  flex-shrink: 20;
  overflow: hidden;
  white-space: nowrap;
}

/* Das Ticket steht immer ganz rechts, mit und ohne Ort und Subagents. */
.tile-meta :deep(.ticket-link),
.tile-meta :deep(.link-offer),
.tile-meta :deep(.link-failed) {
  margin-left: auto;
}

/*
 * „Verknüpfen …“ ist ein Angebot, kein Zustand: Auf der Kachel erscheint es
 * erst unter der Maus oder mit dem Fokus, damit zwanzig Kacheln ruhig bleiben.
 */
.tile-meta :deep(.link-offer) {
  opacity: 0;
}

.session:hover .tile-meta :deep(.link-offer),
.session:focus-within .tile-meta :deep(.link-offer) {
  opacity: 1;
}

@media (hover: none) {
  .tile-meta :deep(.link-offer) {
    opacity: 1;
  }
}

/* Die Subagents als eine Zeile zwischen Ort und Ticket; die Namen stehen im Tooltip. */
.tile-meta :deep(.subagents.compact) {
  flex: 1 1 auto;
  margin: 0;
  font-size: var(--text-s);
}

.tile-meta :deep(.link-failed) {
  flex-wrap: nowrap;
  overflow: hidden;
  white-space: nowrap;
}

.location {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.location svg {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}
</style>
