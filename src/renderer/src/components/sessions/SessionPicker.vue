<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useOverlay } from '../../composables/use-overlay'
import { useWindowKey } from '../../composables/use-window-key'
import { startSessionDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import { originWord, statusClass, sessionStatusWord, titleOf } from '../../sessions/status'
import { cardTitle as titleFor, isUnavailable, openHereIds } from '../../sessions/session-picker'
import { useTerminalsStore } from '../../stores/terminals'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import type { Side } from '../../sessions/split-view'

/**
 * Das Popup mit dem Raster der Sessions. Man zieht eine Kachel an den Rand des
 * Hauptbereichs. Sobald das Ziehen beginnt, wird das Popup unsichtbar; es bleibt
 * im Dokument, bis das Ziehen endet, sonst käme das Ende nicht an der Quelle an.
 */
const props = defineProps<{ sessions: Session[] }>()
const terminals = useTerminalsStore()
const drag = useDragStore()
const mainView = useViewStore()
const t = useMessages()
const popup = useTemplateRef('popup')
const openLeft = useTemplateRef('openLeft')
const selectedId = ref<string>()
let opener: HTMLElement | undefined

/** Jede Session ist höchstens einmal offen. */
const openHere = computed(() => openHereIds(mainView.activeId ?? mainView.readingId, mainView.secondSession?.id))
const unavailable = (session: Session): boolean => isUnavailable(session, openHere.value, terminals.openIds)
const selected = computed(() => props.sessions.find(({ id }) => id === selectedId.value))

/** Der Titel der Karte, bei gesperrten mit dem Grund. */
function cardTitle(session: Session): string {
  return titleFor(
    titleOf(session),
    { openHere: openHere.value.has(session.id), unavailable: unavailable(session) },
    t.value.environment.picker
  )
}

function dragStart(event: DragEvent, session: Session): void {
  if (unavailable(session) || !event.dataTransfer) return event.preventDefault()
  startSessionDrag(event.dataTransfer, session.id)
  drag.sessionDragStarted()
}

async function select(session: Session): Promise<void> {
  if (unavailable(session)) return
  selectedId.value = session.id
  await nextTick()
  openLeft.value?.focus({ preventScroll: true })
}

function choose(side: Side): void {
  if (selected.value && !unavailable(selected.value)) {
    drag.chooseSessionAtEdge(side, selected.value.id)
  }
}

async function dismiss(): Promise<void> {
  drag.closePicker()
  await nextTick()
  if (!drag.pickerOpen && opener?.isConnected) opener.focus({ preventScroll: true })
}

/** Was im Popup den Fokus nehmen kann, in der Reihenfolge des Dokuments. */
const FOCUSABLE = 'button:not(:disabled), [tabindex="0"]'

/**
 * Tab bleibt im Popup: Vom letzten Ziel geht es zum ersten und umgekehrt; liegt der Fokus
 * draußen oder auf dem Popup selbst, kommt er an den Rand, in dessen Richtung man geht.
 */
function trapTab(event: KeyboardEvent): void {
  const targets = [...(popup.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
  const [firstTarget] = targets
  const lastTarget = targets.at(-1)
  if (!firstTarget || !lastTarget) return event.preventDefault()
  const active = document.activeElement
  const inside = active instanceof HTMLElement && popup.value?.contains(active) === true && active !== popup.value
  if (inside && active !== (event.shiftKey ? firstTarget : lastTarget)) return
  event.preventDefault()
  ;(event.shiftKey ? lastTarget : firstTarget).focus({ preventScroll: true })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || drag.picker !== 'open') return
  if (event.key === 'Tab') return trapTab(event)
  if (event.key !== 'Escape') return
  event.preventDefault()
  void dismiss()
}
// Die Tasten gehören dem Popup, solange es oben liegt (technik/137).
useWindowKey(onKeydown, { owner: useOverlay('picker') })
onMounted(() => {
  if (document.activeElement instanceof HTMLElement) opener = document.activeElement
  popup.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="backdrop" :class="{ dragging: drag.picker === 'dragging' }" @click.self="dismiss">
    <div ref="popup" class="popup" role="dialog" :aria-label="t.environment.picker.title" tabindex="-1">
      <h2 class="heading">{{ t.environment.picker.title }}</h2>
      <p class="hint">{{ t.environment.picker.hint }}</p>
      <div class="grid">
        <article
          v-for="session in props.sessions"
          :key="session.id"
          class="card"
          :class="[statusClass(session.status), { disabled: unavailable(session) }]"
          :data-session="session.id"
          :draggable="!unavailable(session)"
          role="button"
          :tabindex="unavailable(session) ? -1 : 0"
          :aria-disabled="unavailable(session)"
          :aria-pressed="selectedId === session.id"
          :title="cardTitle(session)"
          @click="select(session)"
          @keydown.enter.prevent="select(session)"
          @keydown.space.prevent
          @keyup.space.prevent="select(session)"
          @dragstart="dragStart($event, session)"
          @dragend="drag.fileDragEnded()"
        >
          <h3 class="title">{{ titleOf(session) }}</h3>
          <p class="facts">
            <span class="status-word">{{ sessionStatusWord(session.status) }}</span>
            <!-- Schon hier offen: sichtbar statt nur im Tooltip (F22). -->
            <span v-if="openHere.has(session.id)" class="open-label">{{ t.environment.picker.alreadyOpen }}</span>
            <span v-else>{{ originWord(session) }}</span>
          </p>
        </article>
        <p v-if="!sessions.length" class="hint">{{ t.environment.picker.none }}</p>
      </div>
      <!-- Von Anfang an da, damit der Hinweis stimmt und das Popup nicht springt (F20); mit sichtbarem Abbrechen (F23). -->
      <div class="placement">
        <button
          type="button"
          class="button quiet cancel"
          :title="`${t.environment.picker.cancel} (Esc)`"
          @click="dismiss"
        >
          {{ t.environment.picker.cancel }}
        </button>
        <span>{{ selected ? titleOf(selected) : t.environment.picker.chooseFirst }}</span>
        <button
          ref="openLeft"
          type="button"
          class="button"
          :disabled="!selected || unavailable(selected)"
          @click="choose('left')"
        >
          <span class="side-desktop">{{ t.environment.picker.openLeft }}</span>
          <span class="side-mobile">{{ t.environment.picker.openTop }}</span>
        </button>
        <button type="button" class="button" :disabled="!selected || unavailable(selected)" @click="choose('right')">
          <span class="side-desktop">{{ t.environment.picker.openRight }}</span>
          <span class="side-mobile">{{ t.environment.picker.openBottom }}</span>
        </button>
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
  background: var(--backdrop);
}

/* Unsichtbar, aber da: Das Ziehen läuft weiter, die Randzonen darunter bekommen es. */
.dragging {
  visibility: hidden;
}

.popup {
  display: flex;
  flex-direction: column;
  width: min(720px, 90%);
  max-height: calc(100% - 24px);
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  outline: none;
}

.heading {
  margin: 0;
  font-size: var(--text-l);
}

.hint {
  margin: 4px 0 12px;
  color: var(--muted);
  font-size: var(--text-s);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(180px, 100%), 1fr));
  gap: 10px;
  overflow: auto;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 8px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: grab;
}

.card:not(.disabled):hover,
.card[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--line-hover);
}

.card:focus-visible {
  outline-offset: -2px;
}

.card.disabled {
  cursor: not-allowed;
  opacity: 0.48;
}

/* Bis zu zwei Zeilen: Lange, ähnliche Titel bleiben unterscheidbar (F21). */
.title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* Derselbe Punkt mit Wort wie auf der Kachel (F4). */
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

.facts .status-word:empty::before {
  display: none;
}

@media (forced-colors: active) {
  .facts .status-word::before {
    border: 1px solid CanvasText;
  }
}

.facts {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  /* Unten in der Karte: In einer Zeile stehen die Angaben gleich hoch, auch neben zweizeiligen Titeln. */
  margin: auto 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.placement {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.placement > span {
  margin-right: auto;
  color: var(--muted);
  overflow-wrap: anywhere;
  font-size: var(--text-s);
}

.side-mobile {
  display: none;
}

@media (max-width: 560px) {
  .side-desktop {
    display: none;
  }
  .side-mobile {
    display: inline;
  }
}
</style>
