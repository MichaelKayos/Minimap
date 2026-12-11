<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useOverlay } from '../../composables/use-overlay'
import { useWindowKey } from '../../composables/use-window-key'
import { startNewDrag, startSessionDrag, startShellDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import PickerCard from './PickerCard.vue'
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
import { useShellsStore, type ShellEntry } from '../../stores/shells'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'
import { shellStateWord } from '../../terminal/shell-facts'
import type { Edge } from '../../frame/layout'

/**
 * Das Popup für Sessions und Terminals. Man zieht einen Eintrag an die Randzone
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
const props = defineProps<{ sessions: Session[]; opener?: HTMLElement | undefined }>()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const drag = useDragStore()
const mainView = useViewStore()
const startup = useStartupStore()
const t = useMessages()
const words = computed(() => t.value.environment.picker)
const popup = useTemplateRef('popup')
const choice = ref<PickerChoice>()
let restoreTarget: HTMLElement | undefined

/** Jede Session ist höchstens einmal offen: Sessions in einem Feld sind ausgegraut. */
const openHere = computed(() =>
  openHereIds(mainView.retainedPanes.map(({ content }) => (content?.kind === 'session' ? content.id : undefined)))
)
/** Für ein leeres Feld: Die Session kommt hinein, statt daneben. */
const into = computed(() => drag.pickerFor?.mode === 'into')
const pickerKind = computed(() => drag.pickerFor?.kind)
const fixed = computed(() => !!mainView.arrangement?.fixed)
/** Je Seite das kurze Wort auf dem Knopf, der lange Name für Screenreader und die Pfeiltaste. */
const edges = [
  { edge: 'left', word: 'left', name: 'openLeft', key: 'ArrowLeft', arrow: '←' },
  { edge: 'right', word: 'right', name: 'openRight', key: 'ArrowRight', arrow: '→' },
  { edge: 'top', word: 'top', name: 'openTop', key: 'ArrowUp', arrow: '↑' },
  { edge: 'bottom', word: 'bottom', name: 'openBottom', key: 'ArrowDown', arrow: '↓' }
] as const satisfies readonly { edge: Edge; word: string; name: string; key: string; arrow: string }[]
const unavailable = (session: Session): boolean =>
  isUnavailable(session, fixed.value ? new Set() : openHere.value, terminals.openIds)
const selected = computed(() => {
  const now = choice.value
  return now?.kind === 'session' ? props.sessions.find(({ id }) => id === now.id) : undefined
})
const selectedShell = computed(() => (choice.value?.kind === 'shell' ? shells.byId(choice.value.id) : undefined))
const shellRows = computed(() =>
  (pickerKind.value === 'session' ? [] : shells.shells).map((shell) => ({
    shell,
    title: shells.titleOf(shell.id),
    status: shellStateWord(shell, t.value.environment.shell),
    folder: shells.folderOf(shell.id),
    blocked: !fixed.value && !drag.shellAvailable(shell.id)
  }))
)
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
const listedSessions = computed(() => (pickerKind.value === 'shell' ? [] : props.sessions))
const choosable = computed(() => listedSessions.value.filter((session) => !unavailable(session)))
const ordered = computed(() => [...choosable.value, ...listedSessions.value.filter(unavailable)])
const available = computed(() => [
  ...choosable.value.map(({ id }): PickerChoice => ({ kind: 'session', id })),
  ...shellRows.value
    .filter(({ blocked }) => !blocked)
    .map(({ shell }): PickerChoice => ({ kind: 'shell', id: shell.id }))
])
const noItems = computed(() => into.value && !listedSessions.value.length && !shellRows.value.length)
const nothingToChoose = computed(() => into.value && !available.value.length)
const pressed = computed(() => {
  const next = choice.value
  return next && (next.kind === 'new' ? `new:${next.what}` : `${next.kind}:${next.id}`)
})
const selectedTitle = computed(() => {
  if (chosenNew.value) return chosenNew.value.label
  if (selected.value) return titleOf(selected.value)
  if (selectedShell.value) return shells.titleOf(selectedShell.value.id)
  return undefined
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
  drag.sessionDragStarted({ sessionId: session.id })
}

function dragShellStart(event: DragEvent, shell: ShellEntry): void {
  if ((!fixed.value && !drag.shellAvailable(shell.id)) || !event.dataTransfer) return event.preventDefault()
  startShellDrag(event.dataTransfer, shell.id)
  drag.sessionDragStarted({ shellId: shell.id })
}

function dragNewStart(event: DragEvent, card: { what: NewKind; blocked: boolean }): void {
  if (card.blocked || !event.dataTransfer) return event.preventDefault()
  startNewDrag(event.dataTransfer, card.what)
  drag.sessionDragStarted({ fresh: card.what })
}

async function pick(next: PickerChoice): Promise<void> {
  choice.value = next
  await nextTick()
  popup.value?.querySelector<HTMLButtonElement>('.placement button:not(.cancel)')?.focus({ preventScroll: true })
}

async function select(session: Session): Promise<void> {
  if (!unavailable(session)) await pick({ kind: 'session', id: session.id })
}

async function selectShell(shell: ShellEntry): Promise<void> {
  if (fixed.value || drag.shellAvailable(shell.id)) await pick({ kind: 'shell', id: shell.id })
}

async function selectNew(card: { what: NewKind; blocked: boolean }): Promise<void> {
  if (!card.blocked) await pick({ kind: 'new', what: card.what })
}

function choose(edge: Edge): void {
  if (cannotChoose.value) return
  if (chosenNew.value) drag.chooseNewAtEdge(edge, chosenNew.value.what)
  else if (selectedShell.value) drag.chooseShellAtEdge(edge, selectedShell.value.id)
  else if (selected.value) drag.chooseSessionAtEdge(edge, selected.value.id)
}

function chooseInto(): void {
  if (cannotChoose.value) return
  if (selectedShell.value) drag.chooseShellInto(selectedShell.value.id)
  else if (selected.value) drag.chooseSessionInto(selected.value.id)
}

/** Die Überschrift: für ein leeres Feld „hinein“, sonst „daneben“. */
const heading = computed(() => {
  if (pickerKind.value === 'session') return t.value.environment.pane.chooseOnlySession
  if (pickerKind.value === 'shell') return t.value.environment.pane.chooseTerminal
  return into.value ? words.value.intoTitle : words.value.title
})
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
const cannotChoose = computed(() => {
  if (chosenNew.value) return chosenNew.value.blocked
  if (selectedShell.value) return !fixed.value && !drag.shellAvailable(selectedShell.value.id)
  return !selected.value || unavailable(selected.value)
})

async function dismiss(): Promise<void> {
  drag.closePicker()
  await nextTick()
  if (!drag.pickerOpen && restoreTarget?.isConnected) restoreTarget.focus({ preventScroll: true })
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
  restoreTarget = props.opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : undefined)
  const [only, ...others] = available.value
  if (into.value && only && others.length === 0) return void pick(only)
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
      <div v-if="newCards.length" class="new-choices" role="group" :aria-label="words.create">
        <PickerCard
          v-for="card in newCards"
          :key="card.what"
          class="new"
          :data-new="card.what"
          :disabled="card.blocked"
          :pressed="pressed === `new:${card.what}`"
          :title="card.title"
          @choose="selectNew(card)"
          @dragstart="dragNewStart($event, card)"
          @dragend="drag.fileDragEnded()"
        >
          <span class="title"><AppIcon :name="card.icon" /> {{ card.label }}</span>
        </PickerCard>
      </div>
      <div v-if="ordered.length || shellRows.length || noItems" class="grid">
        <section v-if="ordered.length" class="choice-group" aria-labelledby="picker-sessions">
          <h2 id="picker-sessions">{{ t.sidebar.sessions }}</h2>
          <div class="choice-list">
            <PickerCard
              v-for="session in ordered"
              :key="session.id"
              :class="statusClass(session.status)"
              :data-session="session.id"
              :disabled="unavailable(session)"
              :pressed="pressed === `session:${session.id}`"
              :title="cardTitle(session)"
              @choose="select(session)"
              @dragstart="dragStart($event, session)"
              @dragend="drag.fileDragEnded()"
            >
              <span class="title">{{ titleOf(session) }}</span>
              <span class="facts">
                <span class="status-word">{{ sessionStatusWord(session.status) }}</span>
                <span v-if="openHere.has(session.id)" class="reason">{{ words.alreadyOpen }}</span>
                <span v-else-if="unavailable(session)" class="reason">{{ words.locationUnknown }}</span>
                <span v-else>{{ originWord(session) }}</span>
              </span>
            </PickerCard>
          </div>
        </section>
        <section v-if="shellRows.length" class="choice-group" aria-labelledby="picker-terminals">
          <h2 id="picker-terminals">{{ t.sidebar.shells.group }}</h2>
          <div class="choice-list">
            <PickerCard
              v-for="{ shell, title, status, folder, blocked } in shellRows"
              :key="shell.id"
              :data-shell="shell.id"
              :disabled="blocked"
              :pressed="pressed === `shell:${shell.id}`"
              :title="blocked ? words.withReason(title, words.alreadyOpen) : title"
              @choose="selectShell(shell)"
              @dragstart="dragShellStart($event, shell)"
              @dragend="drag.fileDragEnded()"
            >
              <span class="title">{{ title }}</span>
              <span class="facts">
                <span>{{ status }}</span>
                <span v-if="blocked" class="reason">{{ words.alreadyOpen }}</span>
                <span v-else-if="folder" class="folder truncate">{{ folder }}</span>
              </span>
            </PickerCard>
          </div>
        </section>
        <p v-if="noItems" class="empty">{{ words.none }}</p>
      </div>
      <!-- Von Anfang an da, damit das Popup nicht springt (F20); mit sichtbarem Abbrechen (F23). -->
      <div class="placement">
        <p class="selection truncate" aria-live="polite" :title="selectedTitle">
          <template v-if="!cannotChoose && selectedTitle">{{ words.selected(selectedTitle) }}</template>
          <template v-else-if="nothingToChoose && !noItems">{{ words.noneAvailable }}</template>
          <template v-else-if="!noItems">{{ words.chooseItem }}</template>
        </p>
        <button type="button" class="button quiet cancel" @click="dismiss">
          {{ nothingToChoose ? words.close : words.cancel }} <kbd>Esc</kbd>
        </button>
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

<style scoped src="./session-picker.css"></style>
