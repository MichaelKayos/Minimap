<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../shared/session'
import { formatTime } from '../format'
import { useMessages } from '../i18n'
import { currentStep, isComplete, stepLabel } from '../start-steps'
import { locationWord, statusClass, statusWord } from '../status'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import RenameButton from './RenameButton.vue'
import StopButton from './StopButton.vue'
import SubagentList from './SubagentList.vue'

const props = defineProps<{ session: Session }>()
const emit = defineEmits<{ open: [] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const hasTerminal = computed(() => terminals.openIds.includes(props.session.id))
// Auch die Meldung eines gescheiterten Terminals soll man öffnen können.
const openable = computed(() => hasTerminal.value || canOpen(props.session))

const slot = useTemplateRef('slot')
watch(slot, (element) => terminals.setTileSlot(props.session.id, element ?? undefined), {
  flush: 'post'
})
onUnmounted(() => terminals.setTileSlot(props.session.id, undefined))

// Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`).
const tile = useTemplateRef('tile')
const visibility = new IntersectionObserver(([entry]) => {
  if (entry) terminals.setTileVisible(props.session.id, entry.isIntersecting)
})
watch(tile, (element) => {
  visibility.disconnect()
  if (element) visibility.observe(element)
}, { flush: 'post' })
onUnmounted(() => {
  visibility.disconnect()
  terminals.setTileVisible(props.session.id, false)
})
/** Das Terminal wartet, bis es anhängen darf. */
const queued = computed(() => terminals.waitsForTurn(props.session.id))

/** Die neue Session heißt „startet“ und zeigt ihren Schritt, bis das Terminal steht. */
const starting = computed(() => {
  const build = terminals.builds.get(props.session.id)
  return build?.fresh && !isComplete(build) ? build : undefined
})
const stepText = computed(() => {
  if (queued.value) return t.value.environment.terminal.waitingForTurn
  const step = starting.value && currentStep(starting.value)
  if (!step) return undefined
  return step.state === 'failed'
    ? t.value.start.steps.failed(stepLabel(step, false))
    : `${stepLabel(step, starting.value!.waking)} …`
})

function open(): void {
  if (openable.value) emit('open')
}
</script>

<template>
  <article
    ref="tile"
    class="tile session"
    :class="[statusClass(session.status), { openable, 'has-live': hasTerminal }]"
    @click="open"
    @contextmenu.prevent="terminals.showMenu(session)"
  >
    <div class="heading">
      <h2 class="title" :title="session.title">
        <button
          v-if="openable"
          type="button"
          class="open-session"
          :aria-label="session.title ? t.environment.tile.openNamed(session.title) : t.environment.tile.open"
          @click.stop="open"
        >
          <span>{{ session.title ?? '–' }}</span>
        </button>
        <span v-else>{{ session.title ?? '–' }}</span>
      </h2>
      <div class="heading-actions">
        <RenameButton :session="session" />
        <StopButton :session="session" />
      </div>
    </div>
    <p class="facts">
      <span class="status-word" :title="t.environment.tile.status">
        {{ starting ? t.environment.common.starting : statusWord(session.status) }}
      </span>
      <span class="model" :title="session.model">{{ session.model ?? '–' }}</span>
      <time :title="t.environment.tile.lastActivity">{{ formatTime(session.lastActivity) }}</time>
    </p>
    <p v-if="hasTerminal && stepText" class="message step">{{ stepText }}</p>
    <p v-else-if="hasTerminal" class="message" :title="session.lastMessage">{{ session.lastMessage ?? '–' }}</p>
    <!-- Hierher zieht das Live-Terminal der Session. -->
    <div v-if="hasTerminal" ref="slot" class="live"></div>
    <div v-else class="summary">
      <p class="message">{{ session.lastMessage ?? '–' }}</p>
      <p v-if="session.location === 'app'" class="elsewhere">{{ t.environment.tile.otherWindow }}</p>
      <p v-else-if="session.hostApp" class="elsewhere">
        {{ t.environment.tile.runsInHostApp(session.hostApp) }}
      </p>
      <p v-else-if="session.location === 'terminal'" class="elsewhere">
        {{ t.environment.tile.typeBgBefore }} <code>/bg</code> {{ t.environment.tile.typeBgAfter }}
      </p>
      <p v-else-if="session.location === 'nowhere'" class="transcript">
        {{ session.recentMessages?.join('\n') ?? t.environment.tile.noHistory }}
      </p>
    </div>
    <footer class="tile-meta">
      <p class="location" :title="t.environment.tile.location">
        <AppIcon v-if="session.location === 'background'" name="layers" />
        <AppIcon v-else-if="session.location === 'terminal'" name="terminal" />
        <AppIcon v-else-if="session.location === 'app'" name="app" />
        {{ locationWord(session.location) }}
      </p>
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
  border-radius: 12px;
}

.session.openable {
  cursor: pointer;
}

.session.openable:hover {
  border-color: var(--status-color, #51617b);
}

.session:has(.open-session:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.session.status-needs-you {
  --frame: #8d6a42;
  background: #201f20;
}

.session.status-running {
  --frame: #5876ad;
}

.session.status-free {
  --frame: #5a8872;
}

.session.status-needs-you::after,
.session.status-running::after {
  position: absolute;
  inset: 0;
  border: 1px solid var(--status-color);
  border-radius: 11px;
  opacity: 0;
  pointer-events: none;
  content: '';
  animation: status-frame-pulse 2.8s ease-in-out infinite;
  animation-play-state: var(--status-motion, running);
}

.session.status-needs-you::after {
  animation-duration: 2s;
}

/* Nur Deckkraft ändern, damit Chromium nicht das Terminal in der Kachel neu zeichnet. */
@keyframes status-frame-pulse {
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .session.status-needs-you::after,
  .session.status-running::after {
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
  font-size: 15px;
  font-weight: 670;
}

.title span {
  -webkit-line-clamp: 2;
}

.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0 8px;
  align-items: baseline;
  color: var(--muted);
  font-size: 11.5px;
}

.facts .status-word {
  display: inline-flex;
  gap: 5px;
  align-items: center;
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
  border-radius: 7px;
}

.message {
  min-height: 0;
  font-size: 12px;
  -webkit-line-clamp: 2;
}

.has-live .message {
  flex-shrink: 0;
  -webkit-line-clamp: 1;
}

/* Die Terminalfläche bleibt unabhängig von der Farbe der Kachel. */
.live {
  position: relative;
  flex: 1;
  min-height: 82px;
  overflow: hidden;
  /* Wie der Hintergrund in terminal-look.ts. */
  background: var(--base);
  border-radius: 7px;
}

.elsewhere {
  color: var(--muted);
  font-size: 11px;
}

.transcript {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 11px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.tile-meta {
  display: flex;
  flex-shrink: 0;
  justify-content: space-between;
  align-items: flex-start;
  gap: 6px 12px;
}

.tile-meta :deep(.subagents:not(.row)) {
  min-width: 0;
  padding-left: 0;
  font-size: 11px;
}

.tile-meta :deep(ul.subagents) {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px 8px;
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
  font-size: 11px;
}

.location svg {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}
</style>
