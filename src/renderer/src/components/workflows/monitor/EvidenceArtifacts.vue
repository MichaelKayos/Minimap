<script setup lang="ts">
import { relativePath } from '../../../../../shared/workflow/paths'
import { useMessages } from '../../../composables/use-i18n'
import { useViewOpenStore } from '../../../stores/view-open'
defineProps<{ files: string[]; isolated: boolean }>()
const viewOpen = useViewOpenStore()
const t = useMessages()
function file(path: string) {
  if (relativePath(path) === path) void viewOpen.showFile(path)
}
</script>
<template>
  <template v-for="path in files" :key="path">
    <span v-if="isolated">{{ t.workflows.evidence.worktree }} · {{ path }}</span>
    <button v-else type="button" class="button quiet" :data-run-file="path" @click="file(path)">{{ path }}</button>
  </template>
</template>
