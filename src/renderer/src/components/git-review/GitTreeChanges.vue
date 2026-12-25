<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { api } from '../../app/api'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useWorktreeDiff } from '../../composables/use-worktree-diff'
import type { UncommittedFile } from '../../../../shared/git/worktree-details'
const props = defineProps<{ path: string; head: string; label: string }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const files = ref<UncommittedFile[]>()
const diff = useWorktreeDiff()
const busy = ref(false)
const root = computed(() => props.path || null)
async function load() {
  busy.value = true
  files.value = undefined
  try {
    const result = await api.git.worktreeDetails({ path: root.value })
    if (result.ok && (!result.head || result.head === props.head)) files.value = result.uncommitted ?? undefined
  } catch {
    files.value = undefined
  } finally {
    busy.value = false
  }
}
onMounted(load)
</script>
<template>
  <section>
    <strong>{{ label }} · {{ files?.length ?? c.unknown }}</strong>
    <p v-if="busy">{{ messages.gitBar.loading }}</p>
    <button v-else-if="!files" class="button small" @click="load">{{ messages.gitBar.retry }}</button>
    <button
      v-for="file in files"
      :key="file.path"
      class="row"
      @click="diff.open({ worktree: root, comparison: { kind: 'uncommitted' }, path: file.path })"
    >
      {{ file.path }}
    </button>
  </section>
</template>
<style scoped>
section {
  max-height: 160px;
  overflow: auto;
  overflow-wrap: anywhere;
  padding-block: 6px;
  border-bottom: 1px solid var(--line);
}
strong {
  display: block;
  padding: 4px 12px;
}
</style>
