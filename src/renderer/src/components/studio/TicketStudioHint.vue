<script setup lang="ts">
/**
 * „Im Studio öffnen“ an einem Ticket (design-studio/08): Beitrag des Design-Studios zu den Hinweisen an einem Ticket
 * (`ticketHints`, erweiterungen/36), nur in den Details (`place`), wenn der Bereich des Tickets einen Prototyp oder
 * Clickdummy hat. Vorher ein Knopf im Fuß der Details (`TicketFooter.vue`); der Kern gibt nur `TicketRef`.
 */
import { computed } from 'vue'
import type { TicketRef } from '../../../../shared/workflow/ticket-ref'
import { useMessages } from '../../composables/use-i18n'
import { useStudioStore } from '../../stores/studio'

const props = defineProps<{ ticket: TicketRef }>()
const t = useMessages()
const studio = useStudioStore()
const shown = computed(() => props.ticket.place === 'details' && !!studio.studioOfArea(props.ticket.feature))
</script>

<template>
  <button v-if="shown" type="button" class="button quiet studio-action" @click="studio.openArea(ticket.feature)">
    {{ t.studio.openInStudio }}
  </button>
</template>
