<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useOverlay } from '../../composables/use-overlay'
import { useWindowKey } from '../../composables/use-window-key'
import { pickerKeys } from '../../sessions/picker-keys'
import { usePickerChoice } from '../../composables/use-picker-choice'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import PickerCard from './PickerCard.vue'
import PickerPlacement from './PickerPlacement.vue'
import PickerSessionGroup from './PickerSessionGroup.vue'
import PickerShellGroup from './PickerShellGroup.vue'
import SessionFilters from './SessionFilters.vue'
import { useSessionFilters } from '../../stores/session-filters'
import { titleOf } from '../../sessions/status'
import {
  isUnavailable,
  newCards as newCardsFor,
  onlyChoice,
  openHereIds,
  pickerSessions,
  shellCards,
  sideChoices as sideChoicesFor
} from '../../sessions/session-picker'
import { useStartupStore } from '../../stores/startup'
import { useTerminalsStore } from '../../stores/terminals'
import { useShellsStore } from '../../stores/shells'
import { useDragStore } from '../../stores/drag'
import { useViewTabsStore } from '../../stores/view-tabs'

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
const filters = useSessionFilters()
const drag = useDragStore()
const mainViewTabs = useViewTabsStore()
const startup = useStartupStore()
const t = useMessages()
const words = computed(() => t.value.environment.picker)
const popup = useTemplateRef('popup')

/** Jede Session ist höchstens einmal offen: Sessions in einem Feld irgendeines Tabs sind ausgegraut (app-rahmen/94). */
const openHere = computed(() =>
  openHereIds(mainViewTabs.tabPanes.map(({ content }) => (content?.kind === 'session' ? content.id : undefined)))
)
/** Für ein leeres Feld: Die Session kommt hinein, statt daneben. */
const into = computed(() => drag.pickerFor?.mode === 'into')
const unavailable = (session: Session): boolean => isUnavailable(session, openHere.value, terminals.openIds)
const shellRows = computed(() =>
  shellCards(shells.shells.filter(filters.acceptsShellIdentity), { shells, drag }, t.value.environment)
)
/** Die beiden Karten für Neues, nur daneben; Die direkte Platzierung startet eine Terminal-Session. */
const newCards = computed(() =>
  newCardsFor(into.value, t.value, { session: startup.sessionBlock, text: startup.sessionBlockText })
)
const lists = computed(() =>
  pickerSessions({
    sessions: props.sessions.filter(filters.acceptsIdentity),
    shells: shellRows.value,
    openHere: openHere.value,
    unavailable,
    titleOf,
    words: words.value,
    into: into.value
  })
)
const sessionRows = computed(() => lists.value.rows)
const noItems = computed(() => lists.value.noItems)
const nothingToChoose = computed(() => lists.value.nothingToChoose)
const hasGrid = computed(() => lists.value.hasGrid)

const {
  cannotChoose,
  pressed,
  pick,
  select,
  selectShell,
  selectNew,
  choose,
  chooseInto,
  chooseByArrow,
  dragStart,
  dragShellStart,
  dragNewStart
} = usePickerChoice(
  {
    sessions: () => props.sessions,
    unavailable,
    shellAvailable: (id) => drag.shellAvailable(id),
    newCards: () => newCards.value,
    into: () => into.value,
    focusPlacement: async () => {
      await nextTick()
      popup.value?.querySelector<HTMLButtonElement>('.placement button:not(.cancel)')?.focus({ preventScroll: true })
    }
  },
  drag
)

/** Die Überschrift: für ein leeres Feld „hinein“, sonst „daneben“. */
const heading = computed(() => {
  return into.value ? words.value.intoTitle : words.value.title
})
/** Die Seiten-Knöpfe: kurzes Wort mit Pfeiltaste, der lange Name als zugänglicher Name. */
const sideChoices = computed(() => sideChoicesFor(words.value))
const notice = computed(() => (nothingToChoose.value && !noItems.value ? words.value.noneAvailable : ''))
const { dismiss, onKeydown, opened } = pickerKeys(
  {
    popup: () => popup.value,
    opener: () => props.opener,
    open: () => drag.picker === 'open',
    stillOpen: () => drag.pickerOpen,
    only: () => onlyChoice(into.value, lists.value.available),
    pick,
    chooseByArrow
  },
  { close: () => drag.closePicker(), rendered: () => nextTick() }
)
// Die Tasten gehören dem Popup, solange es oben liegt (user-interface/03).
useWindowKey(onKeydown, { owner: useOverlay('picker') })
onMounted(() => opened(document.activeElement instanceof HTMLElement ? document.activeElement : undefined))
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
      <SessionFilters :terminal-providers="shells.agentIds" />
      <div v-if="hasGrid" class="grid">
        <PickerSessionGroup
          v-if="sessionRows.length"
          :rows="sessionRows"
          :pressed="pressed"
          @choose="select"
          @dragstart="dragStart"
          @dragend="drag.fileDragEnded()"
        />
        <PickerShellGroup
          v-if="shellRows.length"
          :rows="shellRows"
          :pressed="pressed"
          @choose="selectShell"
          @dragstart="dragShellStart"
          @dragend="drag.fileDragEnded()"
        />
        <p v-if="noItems" class="empty">{{ words.none }}</p>
      </div>
      <PickerPlacement
        :notice="notice"
        :nothing-to-choose="nothingToChoose"
        :cannot-choose="cannotChoose"
        :into="into"
        :sides="sideChoices"
        @dismiss="dismiss"
        @into="chooseInto"
        @choose="choose"
      />
    </div>
  </div>
</template>

<style scoped src="./session-picker.css"></style>
