<script setup lang="ts">
/** Die geänderten Dateien; die erste steht mit ihrem Diff da. */
import { computed } from 'vue'
import type { RemotePullView } from '../../../../../shared/remote/pulls'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { useRemoteText } from '../../composables/use-remote-text'
import PullFile from './PullFile.vue'

const props = defineProps<{ files: RemotePullView['view']['files'] }>()
const t = useRemoteText()
const messages = usePrMessages()
const items = computed(() => props.files?.items ?? [])
</script>

<template>
  <p v-if="!files" class="empty">{{ t.pulls.noDiff }}</p>
  <p v-else-if="!files.total" class="empty">{{ messages.pullRequests.emptyDiff }}</p>
  <template v-else>
    <p class="quiet sum">{{ t.pulls.files(files.total) }} · +{{ files.added }} −{{ files.removed }}</p>
    <PullFile v-for="(file, index) in items" :key="file.path" :file="file" :open="index === 0" />
    <p v-if="files.total > items.length" class="quiet sum">{{ t.pulls.first(items.length, files.total) }}</p>
  </template>
</template>

<style scoped>
.sum {
  margin: 14px 0 6px;
}
</style>
