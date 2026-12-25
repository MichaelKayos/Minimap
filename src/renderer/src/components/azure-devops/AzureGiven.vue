<script setup lang="ts">
/** Eine genannte Verbindung (azure-devops/02), in Prüfung oder noch unbestätigt; darunter im Slot, was jetzt geht. */
import type { AzureConnection } from '../../../../shared/azure-devops/connection'
import { useAzureMessages } from '../../composables/use-azure-messages'

defineProps<{ connection: AzureConnection; before?: AzureConnection | undefined; unconfirmed?: boolean }>()
const t = useAzureMessages()
</script>

<template>
  <div class="given">
    <p v-if="unconfirmed" class="attention" role="status">
      {{ before ? t.azureDevOps.changedConnection : t.azureDevOps.unconfirmed }}
    </p>
    <dl>
      <dt>{{ t.azureDevOps.organization }}</dt>
      <dd>{{ connection.organization }}</dd>
      <dt>{{ t.azureDevOps.project }}</dt>
      <dd>{{ connection.project }}</dd>
      <template v-if="before">
        <dt>{{ t.azureDevOps.before }}</dt>
        <dd>{{ before.organization }} / {{ before.project }}</dd>
      </template>
    </dl>
    <slot />
  </div>
</template>

<style scoped>
.given {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 420px;
}
.given > :slotted(.button) {
  align-self: flex-start;
}
p {
  margin: 0;
}
.attention {
  color: var(--amber);
}
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 14px;
  margin: 0;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
