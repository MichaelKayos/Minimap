<script setup lang="ts">
/** Ein Dateiknoten mit Ticketbezug (whiteboard-canvas/04): Nummer, Titel und Statuswort des Tickets. */
import { computed } from 'vue'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { useTicketSource } from '../../composables/use-canvas-source'
import { useMessages } from '../../composables/use-i18n'
import CanvasSourceCard from './CanvasSourceCard.vue'

const props = defineProps<{ node: CanvasNode }>()
const t = useMessages()
const source = useTicketSource(() => props.node)
const ticket = computed(() =>
  source.state.value.kind === 'found' || source.state.value.kind === 'moved' ? source.state.value.value : undefined
)
const kind = computed(() =>
  ticket.value ? `${t.value.canvasSources.ticket} #${ticket.value.number}` : t.value.canvasSources.ticket
)
</script>

<template>
  <CanvasSourceCard
    :kind="kind"
    :title="source.title.value"
    :status="source.statusWord.value"
    :state="source.stateWord.value"
    :open-title="t.canvasSources.openTicket(source.title.value)"
    :can-open="!!ticket"
    @open="source.open()"
  />
</template>
