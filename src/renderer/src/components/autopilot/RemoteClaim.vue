<script setup lang="ts">
import type { RemoteTicket } from '../../../../shared/autopilot/queue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ claim: RemoteTicket; label?: boolean }>()
const t = useMessages()
</script>

<template>
  <span class="remote-claim">
    <span v-if="label">{{ t.autopilot.remoteClaim }} · </span>{{ claim.branch }}
    <button v-if="claim.url" type="button" class="link" @click.stop="api.app.openExternal({ url: claim.url })">
      {{ claim.url }}
    </button>
  </span>
</template>

<style scoped>
.remote-claim {
  overflow-wrap: anywhere;
}
.link {
  text-decoration: underline;
  overflow-wrap: anywhere;
}
</style>
