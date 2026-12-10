<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { worktreeName } from '../../../../shared/git/worktrees'
import { formatTime, formatWhen } from '../../shell/format'
import { useMessages } from '../../composables/use-i18n'
import { shortModel } from '../../sessions/model-name'
import { useNow } from '../../composables/use-now'
import {
  hasFailed,
  isStarting,
  pulseDelay,
  startStatusText,
  startTitle,
  tileOrigin,
  tileSummary,
  tileSurface
} from '../../sessions/session-facts'
import { originIcon, originTitle, statusClass, sessionStatusTitle } from '../../sessions/status'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import { useNewSessionStore } from '../../stores/new-session'
import { useSessionMenuStore } from '../../stores/session-menu'
import { useViewStore } from '../../stores/view'
import AppIcon from '../frame/AppIcon.vue'
import TicketLink from '../workflow/TicketLink.vue'
import RenameButton from './RenameButton.vue'
import StopButton from './StopButton.vue'
import SubagentList from './SubagentList.vue'
import TileSurface from './TileSurface.vue'
import WorktreeName from './WorktreeName.vue'

const props = defineProps<{
  session: Session
  /** Eine neue Session, die die Liste noch nicht kennt: Daten aus dem Start (T16). Ohne ID hat sie noch keine. */
  provisional?: boolean
  /** In der Ansicht seines Worktrees steht der Worktree nicht noch einmal auf der Kachel (worktree-management/09, Q28). */
  withoutWorktree?: boolean
}>()
const emit = defineEmits<{
  open: []
  /** Die Stelle auf der Kachel für das Terminal der Session, oder `undefined`: keine mehr. */
  slot: [sessionId: string, element: HTMLElement | undefined]
}>()

const terminals = useTerminalsStore()

const newSessions = useNewSessionStore()

const sessionMenu = useSessionMenuStore()
const view = useViewStore()
const t = useMessages()
/** Die Session steht in der Anordnung hinter dem Raster (app-rahmen/43): Ein Klick führt in ihr Feld. */
const inLayout = computed(() => !!props.session.id && view.sessionsInArrangement.has(props.session.id))
const now = useNow()

// Neu gesetzt, sobald der Status wechselt.
const pulse = computed(() => pulseDelay(props.session.status, Date.now()))
const hasTerminal = computed(() => !!props.session.id && terminals.openIds.includes(props.session.id))
// Auch die Meldung eines gescheiterten Terminals soll man öffnen können.
const openable = computed(() => props.provisional || hasTerminal.value || canOpen(props.session))
/** Der Aufbau: ohne ID der des Starts. */
const build = computed(() => (props.session.id ? terminals.builds.get(props.session.id) : terminals.newSession?.build))
/** Eine Terminal-Fläche hat die Kachel, sobald es ein Terminal gibt oder die Session startet. */
const hasSurface = computed(() => hasTerminal.value || !!props.provisional)

const slot = useTemplateRef('slot')
// Ohne ID gibt es noch kein Terminal, das hierher ziehen könnte.
watch(
  [slot, () => props.session.id],
  ([element, id], [, before]) => {
    if (before && before !== id) emit('slot', before, undefined)
    if (id) emit('slot', id, element ?? undefined)
  },
  { flush: 'post' }
)
onUnmounted(() => {
  if (props.session.id) emit('slot', props.session.id, undefined)
})

// Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`).
const tile = useTemplateRef('tile')
const visibility = new IntersectionObserver(([entry]) => {
  if (entry && props.session.id) terminals.setTileVisible(props.session.id, entry.isIntersecting)
})
watch(
  tile,
  (element) => {
    visibility.disconnect()
    if (element) visibility.observe(element)
  },
  { flush: 'post' }
)
onUnmounted(() => {
  visibility.disconnect()
  if (props.session.id) terminals.setTileVisible(props.session.id, false)
})
/** Das Terminal wartet, bis es anhängen darf. */
const queued = computed(() => terminals.waitsForTurn(props.session.id))

/** Die neue Session heißt „startet“, bis das Terminal steht, oder „gescheitert“. */
const starting = computed(() => isStarting(build.value))
const failed = computed(() => hasFailed(build.value, !props.session.id && !!terminals.newSession?.failure))

/** Was die Terminal-Fläche zeigt, solange es kein Bild gibt (T1): nur hier, einmal. */
const surface = computed(() =>
  tileSurface({
    hasSurface: hasSurface.value,
    build: build.value,
    failed: failed.value,
    queued: queued.value
  })
)

/** Bis zum Titel der gewünschte Name, bei einer neuen Session sonst „Neue Session“, nie „–“ (L3). */
const titleText = computed(() => startTitle(props.session, build.value, !!props.provisional))
const statusText = computed(() =>
  startStatusText(props.session.status, build.value, {
    starting: starting.value,
    failed: failed.value
  })
)
/** Das Model kurz (`model-name.ts`); der Tooltip nennt es ganz. */
const modelText = computed(() => shortModel(props.session.model))
/** Ohne Terminal-Fläche: wo die Session läuft oder ihre letzten Nachrichten. */
const summary = computed(() => tileSummary(props.session))
/** Die Herkunft; fehlt, wenn sich nichts sagen lässt (sessions/40). */
const origin = computed(() => tileOrigin(props.session, !!props.provisional))
/** Nur der Name des Worktrees, direkt nach dem Status (Q27); leer im Hauptordner und ohne Git. */
const worktree = computed(() =>
  props.session.worktree && !props.withoutWorktree ? worktreeName(props.session.worktree) : ''
)

const pulseStyle = computed(() => (pulse.value ? { '--pulse-delay': pulse.value } : undefined))
const openLabel = computed(() =>
  titleText.value ? t.value.environment.tile.openNamed(titleText.value) : t.value.environment.tile.open
)
/** Der Satz aus dem Glossar, bei *braucht dich* dazu der Grund. */
const statusTitle = computed(() => sessionStatusTitle(props.session) ?? t.value.environment.tile.status)

function showMenu(): void {
  if (!props.provisional) sessionMenu.showMenu(props.session)
}

function open(): void {
  if (openable.value) emit('open')
}

/** Neue Session: der Start noch einmal; sonst das Terminal neu anhängen. */
function retry(): void {
  if (!props.session.id) void newSessions.retryNewSession()
  else terminals.retryAttach(props.session.id)
}
</script>

<template>
  <article
    ref="tile"
    class="tile session"
    :class="[statusClass(session.status), { openable, 'has-live': hasTerminal, 'starting-tile': provisional, failed }]"
    :style="pulseStyle"
    @click="open"
    @contextmenu.prevent="showMenu"
  >
    <div class="heading">
      <h2 class="title" :title="titleText">
        <button v-if="openable" type="button" class="open-session" :aria-label="openLabel" @click.stop="open">
          <span>{{ titleText }}</span>
        </button>
        <span v-else>{{ titleText }}</span>
      </h2>
      <div v-if="!provisional" class="heading-actions">
        <RenameButton :session="session" />
        <StopButton :session="session" />
      </div>
    </div>
    <p class="facts" :class="{ 'with-worktree': worktree }">
      <span class="status-word" :class="{ empty: !statusText }" :title="statusTitle">{{ statusText }}</span>
      <WorktreeName v-if="worktree" :name="worktree" :title="worktree" />
      <span class="model" :title="session.model">{{ modelText }}</span>
      <time
        v-if="!provisional"
        :datetime="new Date(session.lastActivity).toISOString()"
        :title="`${t.environment.tile.lastActivity}: ${formatTime(session.lastActivity)}`"
        >{{ formatWhen(session.lastActivity, now) }}</time
      >
    </p>
    <!-- Die letzte Nachricht steht immer hier, über der Fläche, mit und ohne Terminal (app-rahmen/21, F1). -->
    <p class="message" :title="session.lastMessage">{{ session.lastMessage }}</p>
    <!-- Hierher zieht das Live-Terminal der Session. Darüber, bis das Bild steht: Schritt oder Fehler. -->
    <div v-if="hasSurface" ref="slot" class="live">
      <TileSurface v-if="surface" :text="surface.text" :retry="surface.retry" @retry="retry" />
    </div>
    <div v-else class="summary">
      <!-- Wo sie läuft oder ihre letzten Nachrichten; wie sie live erscheint, sagt der Hinweis über dem Raster (Q4). -->
      <template v-if="summary">
        <p v-if="summary.note" class="elsewhere">{{ summary.note }}</p>
        <p v-if="summary.text" class="transcript" :class="{ plain: !!summary.note }">{{ summary.text }}</p>
      </template>
    </div>
    <footer class="tile-meta">
      <p v-if="origin" class="location" :title="originTitle(session)">
        <AppIcon v-if="originIcon(session)" :name="originIcon(session)!" />
        {{ origin }}
      </p>
      <!-- Die Subagents vor dem Ticket: „Verknüpfen“ steht so immer ganz rechts. -->
      <SubagentList :subagents="session.subagents" compact />
      <p class="in-layout" :hidden="!inLayout">{{ t.environment.view.inLayout }}</p>
      <TicketLink v-if="!provisional" :session-id="session.id" />
    </footer>
  </article>
</template>

<style scoped>
.session {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--frame, var(--line));
  border-radius: var(--radius-l);
}

.session.openable {
  cursor: pointer;
}

.session.openable:hover {
  border-color: var(--status-color, var(--line-hover));
}

.session:has(.open-session:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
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
.facts,
.message,
.elsewhere,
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

.heading {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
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

.open-session {
  display: block;
  width: 100%;
  padding: 0;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  outline: 0;
  cursor: pointer;
}

.title {
  min-width: 0;
  font-size: var(--text-l);
  font-weight: 670;
}

/* Eine Zeile: So stehen Statuszeile und Fläche aller Kacheln einer Rasterzeile gleich hoch (F2). */
.title span {
  -webkit-line-clamp: 1;
}

.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0 8px;
  align-items: baseline;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Mit Worktree eine Spalte mehr, direkt nach dem Status; ohne bleibt die Zeile wie zuvor. */
.facts.with-worktree {
  grid-template-columns: auto minmax(0, max-content) minmax(0, 1fr) auto;
}

.facts .status-word {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.facts .status-word.empty::before {
  display: none;
}

.facts .status-word::before {
  width: 7px;
  height: 7px;
  flex: none;
  background: currentColor;
  border-radius: 50%;
  content: '';
}

/*
 * Mit Worktree inline statt Flex: So teilt das Statuswort die Grundlinie mit
 * dem Namen des Worktrees. Ein Flex-Element mit dem Punkt als erstem Kind nähme
 * dessen Unterkante als Grundlinie, dann stünde es tiefer. Ohne Worktree bricht
 * das Statuswort um wie zuvor.
 */
.facts.with-worktree .status-word {
  display: inline;
  white-space: nowrap;
}

.facts.with-worktree .status-word::before {
  display: inline-block;
  margin-inline-end: 5px;
  vertical-align: 1px;
}

.facts .worktree {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.facts time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Model und Zeit sind zwei Angaben, nicht eine (F13). */
.facts .model:not(:empty) + time::before {
  margin-inline-end: 8px;
  content: '·';
}

.facts .model {
  max-width: 100%;
  overflow: hidden;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.summary {
  display: grid;
  align-content: start;
  flex: 1;
  gap: 5px;
  min-height: 74px;
  padding: 9px 10px;
  background: var(--inset);
  border-radius: var(--radius-m);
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

/* Die Terminalfläche bleibt unabhängig von der Farbe der Kachel. */
.live {
  position: relative;
  flex: 1;
  min-height: 82px;
  overflow: hidden;
  /* Wie der Hintergrund in terminal-look.ts. */
  background: var(--base);
  border-radius: var(--radius-m);
}

.elsewhere {
  color: var(--muted);
  font-size: var(--text-s);
}

.starting-tile {
  cursor: pointer;
}

.transcript {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

/* Läuft die Session anderswo, ist der Verlauf der Inhalt und der Ort nur die Notiz darüber. */
.elsewhere {
  font-size: var(--text-s);
}

.elsewhere + .transcript {
  color: var(--text);
  padding-top: 5px;
  border-top: 1px solid var(--line);
}

.in-layout {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.tile-meta {
  display: flex;
  flex-shrink: 0;
  /* Immer genau eine Zeile, mit und ohne Subagents: Das Raster springt nicht. */
  height: 20px;
  align-items: center;
  gap: 12px;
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

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .facts .status-word::before {
    border: 1px solid CanvasText;
  }
}
</style>
