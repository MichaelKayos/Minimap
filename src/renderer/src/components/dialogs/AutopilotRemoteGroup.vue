<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useAutopilotStore } from '../../stores/autopilot'
import RemoteClaim from '../autopilot/RemoteClaim.vue'
import AutopilotTicketGroup from './AutopilotTicketGroup.vue'

const autopilot = useAutopilotStore()
const t = useMessages()
const remote = computed(() => autopilot.view?.remote ?? [])
</script>

<template>
  <AutopilotTicketGroup
    v-if="remote.length"
    name="remote"
    :title="t.autopilot.remoteClaim"
    :count="remote.length"
    :rows="remote.length"
  >
    <li v-for="claim in remote" :key="claim.ticket">
      <RemoteClaim :claim="claim" />
    </li>
  </AutopilotTicketGroup>
</template>
