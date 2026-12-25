<script setup lang="ts">
import { computed } from 'vue'
import { useGitStashesStore } from '../../stores/git-stashes'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { stashLabel, stashFileRows } from '../../git-bar/stash-rows'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
defineEmits<{ open: [target: GitDiffTarget]; ignored: [] }>()
const t = useGitCenterMessages()
const store = useGitStashesStore()
const stashes = computed(() => (store.read.kind === 'read' ? store.read.stashes : undefined))
const chosen = computed(() => stashes.value?.find(store.isSelected))
const result = computed(() => store.selected?.read)
const rows = computed(() =>
  chosen.value && result.value?.kind === 'read' ? stashFileRows(chosen.value, result.value.files.files) : []
)
const notice = computed(() => {
  const read = result.value
  if (!read || read.kind === 'reading') return t.value.gitBar.loading
  if (read.kind === 'failed') return t.value.gitBar.reasons[read.reason]
  const omitted = read.files.fileCount - rows.value.length
  return omitted ? t.value.gitStashes.moreFiles(omitted) : ''
})
</script>
<template>
  <button class="row ignored" @click="$emit('ignored')">{{ t.gitCenter.ignored }}</button>
  <details v-if="stashes">
    <summary>{{ t.gitCenter.stash }} · {{ stashes.length }}</summary>
    <template v-for="stash in stashes" :key="stash.index">
      <button class="row" :aria-expanded="store.isSelected(stash)" @click="store.toggleStash(stash)">
        {{ t.gitStashes.diffOrigin(stash.index) }} · {{ stashLabel(stash) }}
      </button>
      <div v-if="store.isSelected(stash)" class="files">
        <p v-if="notice">{{ notice }}</p>
        <button v-for="row in rows" :key="row.key" class="row" @click="$emit('open', row.target)">
          {{ row.path }}
        </button>
      </div>
    </template>
  </details>
</template>
<style scoped>
.files {
  padding-left: 12px;
}
.ignored {
  color: var(--muted);
}
</style>
