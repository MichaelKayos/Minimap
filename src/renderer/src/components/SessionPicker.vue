<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { Session } from '../../../shared/session'
import { startSessionDrag } from '../file-drag'
import { locationWord, statusClass, statusWord } from '../status'
import { canOpen, useTerminalsStore } from '../stores/terminals'

/**
 * Das Popup mit dem Raster der Sessions. Man zieht eine Kachel an den Rand des
 * Hauptbereichs. Sobald das Ziehen beginnt, wird das Popup unsichtbar; es bleibt
 * im Dokument, bis das Ziehen endet, sonst käme das Ende nicht an der Quelle an.
 */
const props = defineProps<{ sessions: Session[] }>()
const terminals = useTerminalsStore()
const popup = useTemplateRef('popup')

/** Jede Session ist höchstens einmal offen. */
const openHere = computed(
  () => new Set([terminals.activeId, terminals.secondSession?.id].filter(Boolean))
)
const unavailable = (session: Session): boolean =>
  openHere.value.has(session.id) || !(canOpen(session) || terminals.openIds.includes(session.id))

function reason(session: Session): string {
  if (openHere.value.has(session.id)) return ' (schon offen)'
  return unavailable(session) ? ' (Ort noch unbekannt)' : ''
}

function dragStart(event: DragEvent, session: Session): void {
  if (unavailable(session) || !event.dataTransfer) return event.preventDefault()
  startSessionDrag(event.dataTransfer, session.id)
  terminals.sessionDragStarted()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || terminals.picker !== 'open') return
  event.preventDefault()
  terminals.closePicker()
}
onMounted(() => {
  popup.value?.focus()
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div
    class="backdrop"
    :class="{ dragging: terminals.picker === 'dragging' }"
    @click.self="terminals.closePicker()"
  >
    <div ref="popup" class="popup" role="dialog" aria-label="Session daneben öffnen" tabindex="-1">
      <h2 class="heading">Session daneben öffnen</h2>
      <p class="hint">Eine Kachel an den linken oder rechten Rand ziehen.</p>
      <div class="grid">
        <article
          v-for="session in props.sessions"
          :key="session.id"
          class="card"
          :class="[statusClass(session.status), { disabled: unavailable(session) }]"
          :data-session="session.id"
          :draggable="!unavailable(session)"
          :aria-disabled="unavailable(session)"
          :title="`${session.title ?? '–'}${reason(session)}`"
          @dragstart="dragStart($event, session)"
          @dragend="terminals.fileDragEnded()"
        >
          <h3 class="title">{{ session.title ?? '–' }}</h3>
          <p class="facts">
            <span class="status-word">{{ statusWord(session.status) }}</span>
            <span>{{ locationWord(session.location) }}</span>
          </p>
        </article>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 45%);
}

/* Unsichtbar, aber da: Das Ziehen läuft weiter, die Randzonen darunter bekommen es. */
.dragging {
  visibility: hidden;
}

.popup {
  display: flex;
  flex-direction: column;
  width: min(720px, 90%);
  max-height: 80%;
  padding: 16px;
  background: #252526;
  border: 1px solid #3c3c3c;
  border-radius: 8px;
  outline: none;
}

.heading {
  margin: 0;
  font-size: 15px;
}

.hint {
  margin: 4px 0 12px;
  color: #9d9d9d;
  font-size: 12px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
  overflow: auto;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 8px 10px;
  background: #1e1e1e;
  border: 1px solid var(--status-color, #3c3c3c);
  border-radius: 6px;
  cursor: grab;
}

.card.disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.title {
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.facts {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  color: #9d9d9d;
  font-size: 11px;
}
</style>
