<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useOverlay } from '../../composables/use-overlay'
import { useWindowKey } from '../../composables/use-window-key'
import { startNewDrag, startSessionDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import { originWord, statusClass, sessionStatusWord, titleOf } from '../../sessions/status'
import {
  cardTitle as titleFor,
  edgeOfArrow,
  isNewBlocked,
  isUnavailable,
  openHereIds,
  type NewKind,
  type PickerChoice
} from '../../sessions/session-picker'
import { useStartupStore } from '../../stores/startup'
import { useTerminalsStore } from '../../stores/terminals'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import type { Edge } from '../../shell/layout'
import AppIcon from '../frame/AppIcon.vue'

/**
 * Das Popup mit dem Raster der Sessions. Man zieht eine Kachel an die Randzone
 * eines Feldes oder an den äußeren Rand des Hauptbereichs, oder wählt eine
 * Session und eine Seite des Feldes, aus dem das Popup kam. Für ein leeres Feld
 * („Session wählen“) kommt die gewählte Session in dieses Feld. Sobald das
 * Ziehen beginnt, wird das Popup unsichtbar; es bleibt im Dokument, bis das
 * Ziehen endet, sonst käme das Ende nicht an der Quelle an. Vor den Sessions
 * stehen daneben immer „Neue Session“ und „Neues Terminal“ (terminal/50):
 * gewählt und mit einer Seite bestätigt oder an einen Rand gezogen, entsteht
 * dort ein neues Feld mit einer neuen Session bzw. Shell. Die Seite geht auch
 * mit den Pfeiltasten.
 */
const props = defineProps<{ sessions: Session[] }>()
const terminals = useTerminalsStore()
const drag = useDragStore()
const mainView = useViewStore()
const startup = useStartupStore()
const t = useMessages()
const popup = useTemplateRef('popup')
const choice = ref<PickerChoice>()
let opener: HTMLElement | undefined

/** Jede Session ist höchstens einmal offen: Sessions in einem Feld sind ausgegraut. */
const openHere = computed(() =>
  openHereIds(mainView.panes.map(({ content }) => (content?.kind === 'session' ? content.id : undefined)))
)
/** Für ein leeres Feld: Die Session kommt hinein, statt daneben. */
const into = computed(() => drag.pickerFor?.mode === 'into')
const edges: { edge: Edge; label: 'openLeft' | 'openRight' | 'openTop' | 'openBottom' }[] = [
  { edge: 'left', label: 'openLeft' },
  { edge: 'right', label: 'openRight' },
  { edge: 'top', label: 'openTop' },
  { edge: 'bottom', label: 'openBottom' }
]
const unavailable = (session: Session): boolean => isUnavailable(session, openHere.value, terminals.openIds)
const selected = computed(() => {
  const now = choice.value
  return now?.kind === 'session' ? props.sessions.find(({ id }) => id === now.id) : undefined
})
/** Die beiden Karten für Neues, nur daneben; „Neue Session“ ist ohne Claude Code gesperrt wie im Raster. */
const newCards = computed(() =>
  into.value
    ? []
    : (
        [
          { what: 'session', icon: 'plus', label: t.value.environment.common.newSession },
          { what: 'shell', icon: 'terminal', label: t.value.environment.shell.newTerminal }
        ] as const
      ).map((card) => {
        const blocked = isNewBlocked(card.what, startup.sessionBlock)
        return { ...card, blocked, title: (blocked && startup.sessionBlockText) || card.label }
      })
)
const chosenNew = computed(() => {
  const now = choice.value
  return now?.kind === 'new' ? newCards.value.find(({ what }) => what === now.what) : undefined
})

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

function dragNewStart(event: DragEvent, card: { what: NewKind; blocked: boolean }): void {
  if (card.blocked || !event.dataTransfer) return event.preventDefault()
  startNewDrag(event.dataTransfer, card.what)
  drag.sessionDragStarted()
}

async function pick(next: PickerChoice): Promise<void> {
  choice.value = next
  await nextTick()
  popup.value?.querySelector<HTMLButtonElement>('.placement button:not(.cancel)')?.focus({ preventScroll: true })
}

async function select(session: Session): Promise<void> {
  if (!unavailable(session)) await pick({ kind: 'session', id: session.id })
}

async function selectNew(card: { what: NewKind; blocked: boolean }): Promise<void> {
  if (!card.blocked) await pick({ kind: 'new', what: card.what })
}

function choose(edge: Edge): void {
  if (cannotChoose.value) return
  if (chosenNew.value) drag.chooseNewAtEdge(edge, chosenNew.value.what)
  else if (selected.value) drag.chooseSessionAtEdge(edge, selected.value.id)
}

function chooseInto(): void {
  if (selected.value && !unavailable(selected.value)) drag.chooseSessionInto(selected.value.id)
}

/** Überschrift und Hinweis: für ein leeres Feld „hinein“, sonst „daneben“. */
const texts = computed(() => {
  const words = t.value.environment.picker
  return into.value ? { title: words.intoTitle, hint: words.intoHint } : { title: words.title, hint: words.hint }
})
/** Die Knöpfe unten: für ein leeres Feld einer, sonst einer je Seite des Feldes. */
const choices = computed(() =>
  into.value
    ? [{ key: 'into', edge: undefined, label: t.value.environment.picker.openInto, run: chooseInto }]
    : edges.map(({ edge, label }) => ({
        key: edge,
        edge,
        label: t.value.environment.picker[label],
        run: () => choose(edge)
      }))
)
/** Noch nichts gewählt, oder das Gewählte geht nicht (mehr). */
const cannotChoose = computed(() =>
  chosenNew.value ? chosenNew.value.blocked : !selected.value || unavailable(selected.value)
)
/** Unten genannt: die gewählte Session oder Karte. */
const chosenLabel = computed(() =>
  chosenNew.value ? chosenNew.value.label : selected.value ? titleOf(selected.value) : undefined
)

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
  const edge = into.value ? undefined : edgeOfArrow(event.key)
  if (edge && !cannotChoose.value) {
    event.preventDefault()
    return choose(edge)
  }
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
    <div ref="popup" class="popup" role="dialog" :aria-label="texts.title" tabindex="-1">
      <h2 class="heading">{{ texts.title }}</h2>
      <p class="hint">{{ texts.hint }}</p>
      <div class="grid">
        <article
          v-for="card in newCards"
          :key="card.what"
          class="card new"
          :class="{ disabled: card.blocked }"
          :data-new="card.what"
          :draggable="!card.blocked"
          role="button"
          :tabindex="card.blocked ? -1 : 0"
          :aria-disabled="card.blocked"
          :aria-pressed="chosenNew?.what === card.what"
          :title="card.title"
          @click="selectNew(card)"
          @keydown.enter.prevent="selectNew(card)"
          @keydown.space.prevent
          @keyup.space.prevent="selectNew(card)"
          @dragstart="dragNewStart($event, card)"
          @dragend="drag.fileDragEnded()"
        >
          <h3 class="title"><AppIcon :name="card.icon" /> {{ card.label }}</h3>
        </article>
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
          :aria-pressed="selected?.id === session.id"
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
        <p v-if="into && !sessions.length" class="hint">{{ t.environment.picker.none }}</p>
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
        <span>{{ chosenLabel ?? t.environment.picker.chooseFirst }}</span>
        <button
          v-for="choice in choices"
          :key="choice.key"
          type="button"
          class="button"
          :data-edge="choice.edge"
          :disabled="cannotChoose"
          @click="choice.run"
        >
          {{ choice.label }}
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

/* Neues: Zeichen und Wort in einer Zeile, ohne Angaben darunter. */
.card.new .title {
  display: flex;
  gap: 6px;
  align-items: center;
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
</style>
