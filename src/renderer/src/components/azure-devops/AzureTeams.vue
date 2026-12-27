<script setup lang="ts">
/**
 * Der Umschalter zwischen den Backlogs der Teams (azure-devops/14); mit nur einem Team fehlt er. Ein Team, dessen Backlog
 * sich nicht lesen ließ, steht da und lässt sich nicht wählen.
 */
import { computed } from 'vue'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useAzureBacklogListStore } from '../../stores/azure-backlog-list'

const t = useAzureMessages()
const list = useAzureBacklogListStore()
const chosen = computed({
  get: () => list.team?.id ?? '',
  set: (id: string) => void list.chooseTeam(id || undefined)
})
</script>

<template>
  <select v-if="list.teams.teams.length > 1" v-model="chosen" :aria-label="t.azureDevOps.team">
    <option value="">{{ t.azureDevOps.team }} · {{ t.azureDevOps.all }}</option>
    <option v-for="{ id, name, scope } in list.teams.teams" :key="id" :value="id" :disabled="!scope">
      {{ scope ? name : `${name} · ${t.azureDevOps.teamUnread}` }}
    </option>
  </select>
</template>

<style scoped>
select {
  max-width: min(100%, 200px);
}
</style>
