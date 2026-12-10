<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useOverlay } from '../../composables/use-overlay'
import { useWindowKey } from '../../composables/use-window-key'
import { startNewDrag, startSessionDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import { originWord, statusClass, sessionStatusWord, titleOf } from '../../sessions/status'
import {
  cardTitle as titleFor,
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
import type { Edge } from '../../frame/layout'

/**
 * Das Popup mit dem Raster der Sessions. Man zieht eine Kachel an die Randzone
 * eines Feldes oder an den äußeren Rand des Hauptbereichs, oder wählt eine
 * Session und eine Seite des Feldes, aus dem das Popup kam. Für ein leeres Feld
 * („Session wählen“) kommt die gewählte Session in dieses Feld. Sobald das
 * Ziehen beginnt, wird das Popup unsichtbar; es bleibt im Dokument, bis das
 * Ziehen endet, sonst käme das Ende nicht an der Quelle an. Vor den Sessions
 * stehen daneben immer „Neue Session“ und „Neues Terminal“ (terminal/56):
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
/** Je Seite das kurze Wort auf dem Knopf, der lange Name für Screenreader und die Pfeiltaste. */
const edges = [
  { edge: 'left', word: 'left', name: 'openLeft', key: 'ArrowLeft', arrow: '←' },
  { edge: 'right', word: 'right', name: 'openRight', key: 'ArrowRight', arrow: '→' },
  { edge: 'top', word: 'top', name: 'openTop', key: 'ArrowUp', arrow: '↑' },
  { edge: 'bottom', word: 'bottom', name: 'openBottom', key: 'ArrowDown', arrow: '↓' }
] as const satisfies readonly { edge: Edge; word: string; name: string; key: string; arrow: string }[]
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
/** Was man wählen kann, steht vorn; gesperrte Karten folgen, damit sie das Raster nicht zerstückeln. */
const ordered = computed(() => [
  ...props.sessions.filter((session) => !unavailable(session)),
  ...props.sessions.filter(unavailable)
])
const choosable = computed(() => props.sessions.filter((session) => !unavailable(session)))
/**
 * Für ein leeres Feld: Sessions gibt es, aber keine lässt sich wählen; statt gesperrter Knöpfe sagt das
 * Popup das. Daneben gibt es immer „Neues Terminal“ (terminal/56).
 */
const nothingToChoose = computed(() => into.value && props.sessions.length > 0 && choosable.value.length === 0)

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

/** Die Überschrift: für ein leeres Feld „hinein“, sonst „daneben“. */
const heading = computed(() => (into.value ? t.value.environment.picker.intoTitle : t.value.environment.picker.title))
/** Die Seiten-Knöpfe: kurzes Wort mit Pfeiltaste, der lange Name als zugänglicher Name. */
const sideChoices = computed(() =>
  edges.map(({ edge, word, name, key, arrow }) => ({
    edge,
    key,
    arrow,
    word: t.value.environment.picker[word],
    name: t.value.environment.picker[name]
  }))
)
/** Noch nichts gewählt, oder das Gewählte geht nicht (mehr). */
const cannotChoose = computed(() =>
  chosenNew.value ? chosenNew.value.blocked : !selected.value || unavailable(selected.value)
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

/** Mit gewählter Session oder Karte legen die Pfeiltasten sie an die Seite, wie die Knöpfe. */
function chooseByArrow(event: KeyboardEvent): void {
  const side = edges.find(({ key }) => key === event.key)
  if (!side || into.value || cannotChoose.value || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  choose(side.edge)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || drag.picker !== 'open') return
  if (event.key === 'Tab') return trapTab(event)
  if (event.key !== 'Escape') return chooseByArrow(event)
  event.preventDefault()
  void dismiss()
}
// Die Tasten gehören dem Popup, solange es oben liegt (technik/137).
useWindowKey(onKeydown, { owner: useOverlay('picker') })
onMounted(() => {
  if (document.activeElement instanceof HTMLElement) opener = document.activeElement
  const [only, ...others] = choosable.value
  // Für ein leeres Feld kommt nur eine Session in Frage: Sie ist gleich gewählt. Daneben
  // stehen immer auch „Neue Session“ und „Neues Terminal“ (terminal/56).
  if (into.value && only && others.length === 0) return void select(only)
  popup.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="backdrop" :class="{ dragging: drag.picker === 'dragging' }" @click.self="dismiss">
    <div
      ref="popup"
      class="popup modal-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-picker-heading"
      tabindex="-1"
    >
      <header class="dialog-heading">
        <h1 id="session-picker-heading">{{ heading }}</h1>
        <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="dismiss">
          <AppIcon name="close" />
        </button>
      </header>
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
          <span class="title"><AppIcon :name="card.icon" /> {{ card.label }}</span>
        </article>
        <article
          v-for="session in ordered"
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
          <span class="title">{{ titleOf(session) }}</span>
          <span class="facts">
            <span class="status-word">{{ sessionStatusWord(session.status) }}</span>
            <!-- Der Grund steht sichtbar auf der Karte, nicht nur im Tooltip (F22). -->
            <span v-if="openHere.has(session.id)" class="reason">{{ t.environment.picker.alreadyOpen }}</span>
            <span v-else-if="unavailable(session)" class="reason">{{ t.environment.picker.locationUnknown }}</span>
            <span v-else>{{ originWord(session) }}</span>
          </span>
        </article>
        <p v-if="into && !sessions.length" class="empty">{{ t.environment.picker.none }}</p>
      </div>
      <!-- Von Anfang an da, damit das Popup nicht springt (F20); mit sichtbarem Abbrechen (F23). -->
      <div class="placement actions">
        <button type="button" class="button quiet cancel" @click="dismiss">
          {{ nothingToChoose ? t.environment.picker.close : t.environment.picker.cancel }} <kbd>Esc</kbd>
        </button>
        <span class="selection truncate" aria-live="polite">
          <template v-if="nothingToChoose">{{ t.environment.picker.noneAvailable }}</template>
        </span>
        <template v-if="!nothingToChoose">
          <button v-if="into" type="button" class="button primary" :disabled="cannotChoose" @click="chooseInto">
            {{ t.environment.picker.openInto }}
          </button>
          <div v-else class="sides" role="group" :aria-label="t.environment.picker.sides">
            <button
              v-for="side in sideChoices"
              :key="side.edge"
              type="button"
              class="button"
              :data-edge="side.edge"
              :aria-label="side.name"
              :aria-keyshortcuts="side.key"
              :disabled="cannotChoose"
              @click="choose(side.edge)"
            >
              {{ side.word }} <kbd aria-hidden="true">{{ side.arrow }}</kbd>
            </button>
          </div>
        </template>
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

/* Rahmen, Kopf und Leiste aus `modal-dialog` (dialogs.css); kein natives `<dialog>`,
   dessen oberste Ebene beim Ziehen die Randzonen verdecken würde. */
.popup {
  display: flex;
  flex-direction: column;
  width: min(720px, 90%);
  max-height: calc(100% - 24px);
  outline: none;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
  gap: 8px;
  padding: 16px;
  overflow: auto;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: grab;
}

.card:not(.disabled):hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

.card[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--line-accent);
}

.card:focus-visible {
  outline-offset: -2px;
}

/* Gesperrt ohne Deckkraft: Statusfarbe und Grund bleiben lesbar, nur die Fläche tritt zurück. */
.card.disabled {
  background: transparent;
  cursor: not-allowed;
}

.card.disabled .title {
  color: var(--muted);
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
  overflow: hidden;
  font-size: var(--text-m);
  font-weight: 650;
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
  margin-top: auto;
  color: var(--muted);
  font-size: var(--text-s);
}

.empty {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--muted);
}

.selection {
  flex: 1 1 0;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Die vier Seiten brechen nur gemeinsam um, nie ein Knopf allein. */
.sides {
  display: flex;
  gap: 6px;
}

.sides kbd {
  min-width: 1ch;
  text-align: center;
}
</style>
