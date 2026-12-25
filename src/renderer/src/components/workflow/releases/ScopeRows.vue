<script setup lang="ts">
/**
 * Der aufgelöste Umfang auf der Seite eines Releases: je Eintrag eine Zeile, unter Epic und Feature ihre Tickets; der
 * Titel eines Epics oder Features führt zu seinem Board.
 */
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { kindIcons, type ScopeCard } from '../../../workflow/releases-view'
import ReleaseProgress from './ReleaseProgress.vue'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketRows from './ScopeTicketRows.vue'
import ScopeTitle from './ScopeTitle.vue'
import './framed-list.css'

defineProps<{ cards: readonly ScopeCard[] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.releases)
</script>

<template>
  <ul class="framed-list scope-rows">
    <li v-for="card in cards" :key="card.key">
      <ScopeRow v-if="!card.found" missing :title="card.title" :kind="words.common.kind[card.kind]" />
      <ScopeRow
        v-else-if="card.kind !== 'ticket'"
        :icon="kindIcons[card.kind]"
        :title="card.title"
        :kind="words.common.kind[card.kind]"
      >
        <template #title><ScopeTitle :kind="card.kind" :id="card.id" :title="card.title" /></template>
        <ReleaseProgress
          class="stand"
          :progress="card.progress"
          :states="card.states"
          :empty="t.workflow.features.noTickets"
        />
      </ScopeRow>
      <ScopeTicketRows v-if="card.tickets.length" :tickets="card.tickets" :nested="card.kind !== 'ticket'" />
    </li>
  </ul>
</template>

<style scoped>
.stand {
  flex: 0 1 280px;
}
</style>
