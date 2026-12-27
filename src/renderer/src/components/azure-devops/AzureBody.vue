<script setup lang="ts">
/**
 * Der Inhalt der Seite „Azure DevOps“: ohne bestätigte Verbindung das Verbinden, darunter die Liste (azure-devops/05).
 * Sie kommt aus den Dateien und steht deshalb auch unter einer unbestätigten Verbindung, mit ihrem Stand darüber.
 */
import { computed } from 'vue'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useAzureBacklogStore } from '../../stores/azure-backlog'
import { useAzureBacklogListStore } from '../../stores/azure-backlog-list'
import { useAzureDevOpsStore } from '../../stores/azure-devops'
import AzureBacklog from './AzureBacklog.vue'
import AzureConnect from './AzureConnect.vue'
import AzureStand from './AzureStand.vue'

const t = useAzureMessages()
const store = useAzureDevOpsStore()
const backlog = useAzureBacklogStore()
const list = useAzureBacklogListStore()

const connected = computed(() => store.state?.kind === 'connected')
const listed = computed(() => !!store.connection && !!list.items?.length)
/** Bestätigt nennt der Kopf der Seite den Stand. */
const standing = computed(() => store.state?.kind === 'unconfirmed' || (!connected.value && listed.value))
const empty = computed(() => connected.value && list.items && backlog.state?.fetched && !backlog.running)
</script>

<template>
  <div class="body">
    <AzureConnect v-if="!connected" />
    <div v-if="standing" class="stand-line"><AzureStand /></div>
    <AzureBacklog v-if="listed" :class="{ below: standing }" />
    <p v-else-if="empty" class="notice" role="status">{{ t.azureDevOps.none }}</p>
  </div>
</template>

<style scoped>
.stand-line {
  margin-top: 24px;
}
.below {
  margin-top: 12px;
}
</style>
