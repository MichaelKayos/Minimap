<script setup lang="ts">
import { computed } from 'vue'
import { useNativeStart } from '../../composables/use-native-start'
import { useMessages } from '../../composables/use-i18n'
import { NO_WORKTREE } from '../../sessions/worktree-choice'

const props = defineProps<{ instanceId: string; projectPath: string }>()
const t = useMessages()
const { folder, folders, status, locked, accepted, error, canStart, start, connection, words, claude } = useNativeStart(
  NO_WORKTREE,
  props.instanceId
)
const worktree = computed(() => {
  const path = folders.value.find((item) => item.key === folder.value)?.path
  return path === props.projectPath ? NO_WORKTREE : path
})
defineExpose({ start, canStart, locked, accepted, worktree })
</script>
<template>
  <select
    v-if="folders.length"
    class="folder"
    v-model="folder"
    :disabled="locked"
    :aria-label="t.composer.folder"
    :title="worktree"
  >
    <option v-for="item in folders" :key="item.key" :value="item.key">
      {{ item.path === projectPath ? t.composer.root : item.path }}{{ item.busy ? ' · ' + words.busy : '' }}
    </option>
  </select>
  <small v-if="connection === 'ready'">{{ t.composer.readOnly }}</small>
  <small v-else role="status">{{ status }}</small>
  <details v-if="claude">
    <summary>{{ t.composer.access }}</summary>
    {{ words.claude.billing }}
  </details>
  <small v-if="error" role="alert">{{ error }}</small>
</template>
<style scoped>
select {
  max-width: min(230px, 100%);
  min-width: 0;
  text-overflow: ellipsis;
}
summary {
  cursor: pointer;
}
details[open] {
  flex-basis: 100%;
}
details,
small {
  font-size: var(--text-s);
  color: var(--muted);
}
[role='alert'] {
  color: var(--red);
}
</style>
