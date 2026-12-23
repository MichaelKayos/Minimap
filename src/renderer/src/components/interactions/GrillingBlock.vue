<script setup lang="ts">
/**
 * Der Baustein `grilling` im App-Rahmen (agent-driven-interactions/15, fuehrung.md „Grilling“, E1): geführt durch
 * eine Frage oder eng gekoppelte Gruppe, daneben die Übersicht; beide lesen und ändern denselben lokalen Entwurf
 * im Hauptprozess (`select` mit `grilling`). Kein lokaler Schritt sendet etwas. Senden, Ablehnen und „Später“
 * (Pausieren) bleiben die Aktionen des Rahmens; die Rückfrage zu einem Schritt sendet erst nach ihrer Bestätigung
 * mit Empfänger und Umfang.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { GrillingOp } from '../../../../shared/interactions/quick/grilling-round'
import { useMessages } from '../../composables/use-i18n'
import { roundViewOf, sentAnswersOf } from '../../interactions/grilling-view'
import { titleOf } from '../../sessions/status'
import { useInteractionsStore } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'
import GrillingAdoptions from './GrillingAdoptions.vue'
import GrillingGuide from './GrillingGuide.vue'
import GrillingOverview from './GrillingOverview.vue'
import GrillingSummary from './GrillingSummary.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const sessions = useSessionsStore()

const view = computed(() => roundViewOf(props.item))
/** Die gesendeten Antworten (Ticket 16): Nach dem Senden zeigt der Baustein ihre Zusammenfassung und die Übernahme. */
const sent = computed(() => sentAnswersOf(props.item))
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const session = computed(() => sessions.sessions?.find((row) => row.id === props.item.sessionId))
/** Der Empfänger einer Rückfrage: die Session mit ihrem Namen (wie die Vorschau im Rahmen). */
const recipient = computed(() => t.value.interactions.recipient(session.value && titleOf(session.value)))

function play(op: GrillingOp): void {
  if (!disabled.value) void store.select(props.item, { grilling: op })
}

const research = (stepId: string): Promise<boolean> => store.research(props.item, stepId)
</script>

<template>
  <div v-if="view" class="grilling" data-test="block-grilling">
    <template v-if="sent">
      <GrillingSummary :frame="view.frame" :answers="sent" />
      <GrillingAdoptions :item="item" :frame="view.frame" />
    </template>
    <GrillingGuide
      v-else-if="view.round.current"
      :view="view"
      :current="view.round.current"
      :recipient="recipient"
      :disabled="disabled"
      :research="research"
      @op="play"
    />
    <GrillingOverview v-else :view="view" :disabled="disabled" @op="play" />
  </div>
</template>

<style scoped>
.grilling {
  display: grid;
  gap: 12px;
  min-width: 0;
}
</style>
