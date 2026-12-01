<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { statusClass, statusWord } from '../status'
import { canOpen, stopOption, useTerminalsStore } from '../stores/terminals'
import RenameButton from './RenameButton.vue'
import ResumeButton from './ResumeButton.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import type { Half } from '../split-view'

/** Die Kopfzeile des Vollbilds mit Statusstreifen. */
const props = defineProps<{
  sessionId: string
  sessions: Session[]
  /** Gibt den Wechsel-Kästchen ihre Reihenfolge. */
  raster: Session[]
  /** In welcher Hälfte des Hauptbereichs die Kopfzeile steht. */
  half?: Half
}>()
defineEmits<{ back: []; open: [sessionId: string] }>()

const terminals = useTerminalsStore()
const session = computed(() => props.sessions.find(({ id }) => id === props.sessionId))
// Bei Ort *Terminal* fehlt der Knopf; ein gesperrter steht nur im Menü.
const stoppable = computed(() => {
  const option = session.value && stopOption(session.value)
  return !!option && !option.blocked
})
// Archivierte fehlen im Raster. Die Session im Vollbild darf selbst eine sein.
const others = computed(() => props.raster.filter(({ id }) => id !== props.sessionId))
/** Jede Session ist höchstens einmal offen: Die der anderen Hälfte lässt sich hier nicht öffnen. */
const otherHalfId = computed(() =>
  props.half === 'secondary' ? terminals.activeId : terminals.secondSession?.id
)
const cannotOpen = (other: Session): boolean => !canOpen(other) || other.id === otherHalfId.value

function subagents(count: number | undefined): string {
  return count === 1 ? '1 Subagent' : `${count ?? '–'} Subagents`
}

/** Der Status steht auch hier als Wort, nicht nur als Farbe. */
function switchLabel(other: Session): string {
  // Ohne bekannten Ort weiß die App nicht, wie sie die Session zeigen soll.
  const hint = other.id === otherHalfId.value ? ', in der anderen Hälfte offen' : canOpen(other) ? '' : ', Ort noch unbekannt, lässt sich nicht öffnen'
  return `${other.title ?? '–'} (${statusWord(other.status)}${hint})`
}
</script>

<template>
  <header class="bar" :class="statusClass(session?.status)">
    <button
      type="button"
      class="button back"
      title="Zurück zum Raster"
      @click="$emit('back')"
    >
      ◀ Raster
    </button>
    <h1 class="title" :title="session?.title">{{ session?.title ?? '–' }}</h1>
    <span class="status-word" title="Status">{{ statusWord(session?.status) }}</span>
    <span class="fact" title="Model">{{ session?.model ?? '–' }}</span>
    <span class="fact">{{ subagents(session?.subagents?.length) }}</span>
    <nav v-if="others.length" class="switches" aria-label="Zu einer anderen Session wechseln">
      <button
        v-for="other in others"
        :key="other.id"
        type="button"
        class="switch"
        :class="statusClass(other.status)"
        :title="switchLabel(other)"
        :aria-label="switchLabel(other)"
        :disabled="cannotOpen(other)"
        @click="$emit('open', other.id)"
      ></button>
    </nav>
    <div class="actions">
      <RenameButton v-if="session" :session="session" />
      <button
        v-if="stoppable"
        type="button"
        class="button"
        @click="terminals.stop(session!)"
      >
        ■ Beenden
      </button>
      <ResumeButton :session="session" />
      <SplitSessionButton />
      <button
        v-if="terminals.splitView.second"
        type="button"
        class="button close-half"
        title="Diese Hälfte schließen"
        aria-label="Diese Hälfte schließen"
        @click="terminals.closeHalf(half ?? 'primary')"
      >
        ✕
      </button>
    </div>
  </header>
</template>

<style scoped>
/* Immer gleich hoch: Davon hängt die Größe aller Terminals ab. */
.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 14px;
  height: var(--header-height);
  box-sizing: border-box;
  padding: 0 12px;
  overflow: hidden;
  white-space: nowrap;
  background: color-mix(in srgb, var(--status-color, #252526) 12%, #252526);
  border-top: 4px solid var(--status-color, #3c3c3c);
}

.back,
.status-word {
  flex-shrink: 0;
}

.fact {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.title {
  min-width: 0;
  max-width: 40ch;
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.fact {
  color: #9d9d9d;
  font-size: 12px;
}

/* Bei vielen Sessions scrollen die Kästchen, statt das Terminal zu verdrängen. */
.switches {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  min-width: 37px;
  justify-content: flex-end;
  gap: 5px;
  max-height: 37px;
  margin-left: auto;
  overflow: auto;
}

/* Ganz rechts, auch ohne Wechsel-Kästchen. */
.actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  margin-left: auto;
}

.switches + .actions {
  margin-left: 0;
}

.switch {
  width: 16px;
  height: 16px;
  padding: 0;
  background: var(--status-color, transparent);
  border: 1px solid var(--status-color, #6e7681);
  border-radius: 3px;
  cursor: pointer;
}

/* Die Farbe bleibt: Sie zeigt auch hier den Status. */
.switch:disabled {
  cursor: default;
}
</style>
