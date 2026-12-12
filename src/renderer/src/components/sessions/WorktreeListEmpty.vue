<script setup lang="ts">
/** Unter dem Hauptordner im Reiter „Worktrees“: keine Treffer für die Suche, oder es gibt keine Worktrees. */
import { useMessages } from '../../composables/use-i18n'

defineProps<{
  /** `noMatch`: die Suche trifft nichts; `none`: ohne Suche und ohne Worktrees; sonst nichts. */
  state: 'noMatch' | 'none' | undefined
  query: string
}>()
const emit = defineEmits<{ clear: [] }>()

const t = useMessages()
</script>

<template>
  <div v-if="state === 'noMatch'" class="empty">
    <p role="status">{{ t.sidebar.worktreeList.noMatch(query) }}</p>
    <button type="button" class="button quiet" @click="emit('clear')">{{ t.sidebar.clearSearch }}</button>
  </div>
  <p v-else-if="state === 'none'" class="empty">{{ t.sidebar.worktreeList.none }}</p>
</template>

<style scoped src="./worktree-list-empty.css"></style>
