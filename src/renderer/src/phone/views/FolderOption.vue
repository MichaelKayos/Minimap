<script setup lang="ts">
/** Der Arbeitsordner: Hauptordner oder neuer Worktree. Bei einem Pull Request steht er fest. */
import { useRemoteText } from '../composables/use-remote-text'
import { selectValue } from '../select-value'
import type { StartChoice } from '../start-choice'

defineProps<{ folder: StartChoice['folder']; worktree: boolean; inPull: boolean }>()
defineEmits<{ pick: [folder: StartChoice['folder']] }>()
const t = useRemoteText()
const folderOf = (event: Event): StartChoice['folder'] => (selectValue(event) === 'worktree' ? 'worktree' : 'main')
</script>

<template>
  <select v-if="inPull" :aria-label="t.folder" disabled>
    <option>{{ t.folders.pull }}</option>
  </select>
  <select v-else :aria-label="t.folder" :value="folder" @change="$emit('pick', folderOf($event))">
    <option value="main">{{ t.folders.main }}</option>
    <option v-if="worktree" value="worktree">{{ t.folders.worktree }}</option>
  </select>
</template>
