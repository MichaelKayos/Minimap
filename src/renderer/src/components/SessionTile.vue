<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../shared/session'
import { formatTime, formatWhen } from '../format'
import { useMessages } from '../i18n'
import { useNow } from '../now'
import { connectingLine, failureLine, isComplete, stepLine } from '../start-steps'
import { originIcon, originTitle, originWord, statusClass, statusHint, sessionStatusWord, titleOf } from '../status'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import TicketLink from './workflow/TicketLink.vue'
import RenameButton from './RenameButton.vue'
import StopButton from './StopButton.vue'
import SubagentList from './SubagentList.vue'

const props = defineProps<{
  session: Session
  /** Eine neue Session, die die Liste noch nicht kennt: Daten aus dem Start (T16). Ohne ID hat sie noch keine. */
  provisional?: boolean
}>()
const emit = defineEmits<{ open: [] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const now = useNow()

/**
 * Atmen nur bei „braucht dich“ (app-rahmen/21, Q1), und alle Kacheln im selben
 * Takt: Die Verzögerung setzt jede Kachel auf die Wanduhr, statt beim Einhängen
 * neu zu beginnen (F9). Neu gesetzt, sobald der Status wechselt.
 */
const PULSE_MS = 2800
const pulseDelay = computed(() => props.session.status === 'needs-you'
  ? `${-(Date.now() % PULSE_MS)}ms`
  : undefined)
const hasTerminal = computed(() => !!props.session.id && terminals.openIds.includes(props.session.id))
// Auch die Meldung eines gescheiterten Terminals soll man öffnen können.
const openable = computed(() => props.provisional || hasTerminal.value || canOpen(props.session))
/** Der Aufbau: ohne ID der des Starts. */
const build = computed(() => props.session.id
  ? terminals.builds.get(props.session.id)
  : terminals.newSession?.build)
/** Eine Terminal-Fläche hat die Kachel, sobald es ein Terminal gibt oder die Session startet. */
const hasSurface = computed(() => hasTerminal.value || props.provisional)

const slot = useTemplateRef('slot')
// Ohne ID gibt es noch kein Terminal, das hierher ziehen könnte.
watch([slot, () => props.session.id], ([element, id], [, before]) => {
  if (before && before !== id) terminals.setTileSlot(before, undefined)
  if (id) terminals.setTileSlot(id, element ?? undefined)
}, { flush: 'post' })
onUnmounted(() => {
  if (props.session.id) terminals.setTileSlot(props.session.id, undefined)
})

// Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`).
const tile = useTemplateRef('tile')
const visibility = new IntersectionObserver(([entry]) => {
  if (entry && props.session.id) terminals.setTileVisible(props.session.id, entry.isIntersecting)
})
watch(tile, (element) => {
  visibility.disconnect()
  if (element) visibility.observe(element)
}, { flush: 'post' })
onUnmounted(() => {
  visibility.disconnect()
  if (props.session.id) terminals.setTileVisible(props.session.id, false)
})
/** Das Terminal wartet, bis es anhängen darf. */
const queued = computed(() => terminals.waitsForTurn(props.session.id))

/** Die neue Session heißt „startet“, bis das Terminal steht, oder „gescheitert“. */
const starting = computed(() => !!build.value?.fresh && !isComplete(build.value))
const failed = computed(() => build.value?.failure !== undefined ||
  (!props.session.id && !!terminals.newSession?.failure))

/**
 * Was die Terminal-Fläche zeigt, solange es kein Bild gibt (T1): den laufenden
 * Schritt, „Wartet auf Verbindung …“ oder den Fehler mit „Erneut versuchen“.
 * Nur hier, einmal.
 */
const surface = computed((): { text: string; retry: boolean } | undefined => {
  if (!hasSurface.value) return undefined
  const current = build.value
  if (failed.value && current) return { text: failureLine(current), retry: true }
  if (queued.value) return { text: t.value.environment.terminal.waitingForTurn, retry: false }
  if (!current) return { text: connectingLine(), retry: false }
  return isComplete(current) ? undefined : { text: stepLine(current), retry: false }
})

/** Bis zum Titel der gewünschte Name, bei einer neuen Session sonst „Neue Session“, nie „–“ (L3). */
const titleText = computed(() => props.session.title || build.value?.name ||
  (props.provisional || build.value?.fresh ? t.value.environment.common.newSession : titleOf(props.session)))
const statusText = computed(() => {
  if (failed.value && starting.value) return t.value.environment.common.startFailed
  if (starting.value || (build.value?.fresh && !props.session.status)) return t.value.environment.common.starting
  return sessionStatusWord(props.session.status)
})
/**
 * Das Model kurz, damit es neben Status und Zeit nicht vorlaut wird:
 * „claude-sonnet-5-5“ heißt „sonnet-5-5“, ein Datum dahinter fällt weg. Der Tooltip nennt es ganz.
 */
const modelText = computed(() => props.session.model?.replace(/^claude-/, '').replace(/-\d{8}$/, ''))
/**
 * Die Herkunft. Fehlt, wenn sich nichts sagen lässt, statt „–“: Auf vielen
 * Kacheln wäre der Strich nur Rauschen (sessions/40). Fehlt auch bei einer startenden Session.
 */
const origin = computed(() => {
  const { origin: from, location } = props.session
  // Dieselbe Bedingung wie in `originWord`: Ohne sie sagte es nur „unbekannt“.
  return props.provisional || (!from && location !== 'background') ? '' : originWord(props.session)
})

function open(): void {
  if (openable.value) emit('open')
}

/** Neue Session: der Start noch einmal; sonst das Terminal neu anhängen. */
function retry(): void {
  if (!props.session.id) void terminals.retryNewSession()
  else terminals.retryAttach(props.session.id)
}
</script>

<template>
  <article
    ref="tile"
    class="tile session"
    :class="[statusClass(session.status), { openable, 'has-live': hasTerminal, 'starting-tile': provisional, failed }]"
    :style="pulseDelay ? { '--pulse-delay': pulseDelay } : undefined"
    @click="open"
    @contextmenu.prevent="!provisional && terminals.showMenu(session)"
  >
    <div class="heading">
      <h2 class="title" :title="titleText">
        <button
          v-if="openable"
          type="button"
          class="open-session"
          :aria-label="titleText ? t.environment.tile.openNamed(titleText) : t.environment.tile.open"
          @click.stop="open"
        >
          <span>{{ titleText }}</span>
        </button>
        <span v-else>{{ titleText }}</span>
      </h2>
      <div v-if="!provisional" class="heading-actions">
        <RenameButton :session="session" />
        <StopButton :session="session" />
      </div>
    </div>
    <p class="facts">
      <span
        class="status-word"
        :class="{ empty: !statusText }"
        :title="statusHint(session.status) ?? t.environment.tile.status"
      >{{ statusText }}</span>
      <span class="model" :title="session.model">{{ modelText }}</span>
      <time
        v-if="!provisional"
        :datetime="new Date(session.lastActivity).toISOString()"
        :title="`${t.environment.tile.lastActivity}: ${formatTime(session.lastActivity)}`"
      >{{ formatWhen(session.lastActivity, now) }}</time>
    </p>
    <!-- Die letzte Nachricht steht immer hier, über der Fläche, mit und ohne Terminal (app-rahmen/21, F1). -->
    <p class="message" :title="session.lastMessage">{{ session.lastMessage }}</p>
    <!-- Hierher zieht das Live-Terminal der Session. Darüber, bis das Bild steht: Schritt oder Fehler. -->
    <div v-if="hasSurface" ref="slot" class="live">
      <div v-if="surface" class="surface" :class="{ failed: surface.retry }" :role="surface.retry ? 'alert' : 'status'">
        <p class="step">{{ surface.text }}</p>
        <button v-if="surface.retry" type="button" class="button" @click.stop="retry">
          {{ t.start.steps.retry }}
        </button>
      </div>
    </div>
    <div v-else class="summary">
      <p v-if="session.location === 'app'" class="elsewhere">{{ t.environment.tile.otherWindow }}</p>
      <p v-else-if="session.hostApp" class="elsewhere">
        {{ t.environment.tile.runsInHostApp(session.hostApp) }}
      </p>
      <!-- Wie sie live erscheint, sagt der Hinweis über dem Raster einmal für alle (Q4). -->
      <p v-else-if="session.location === 'terminal'" class="elsewhere">{{ t.environment.tile.inTerminal }}</p>
      <p v-else-if="session.location === 'nowhere'" class="transcript">
        {{ session.recentMessages?.join('\n') ?? t.environment.tile.noHistory }}
      </p>
    </div>
    <footer class="tile-meta">
      <p v-if="origin" class="location" :title="originTitle(session)">
        <AppIcon v-if="originIcon(session)" :name="originIcon(session)!" />
        {{ origin }}
      </p>
      <TicketLink v-if="!provisional" :session-id="session.id" />
      <SubagentList :subagents="session.subagents" />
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

/* Über der Terminal-Fläche, bis das Bild steht: Schritt oder Fehler, mittig (T1). */
.surface {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  padding: 8px;
  text-align: center;
  background: var(--base);
}

.surface .step {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.surface.failed .step {
  color: var(--text);
}

.surface .button {
  min-height: 26px;
  padding: 3px 10px;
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
  -webkit-line-clamp: 2;
}

.tile-meta {
  display: flex;
  flex-shrink: 0;
  /* Auch ohne Ort und Subagents eine Zeile hoch. */
  min-height: 16px;
  justify-content: space-between;
  align-items: flex-start;
  gap: 6px 12px;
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

.tile-meta :deep(.subagents:not(.row)) {
  min-width: 0;
  margin-left: auto;
  padding-left: 0;
  font-size: var(--text-s);
}

.tile-meta :deep(ul.subagents) {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  /* Jeder Subagent ein eigener Eintrag, nicht eine durchlaufende Zeile (F7). */
  gap: 2px 16px;
  max-height: 46px;
}

.tile-meta :deep(li) {
  max-width: 100%;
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
