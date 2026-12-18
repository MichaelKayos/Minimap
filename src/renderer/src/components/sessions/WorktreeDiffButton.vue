<script setup lang="ts">
/**
 * „Diff“ in der Vorschau einer Datei, die aus einer Liste der Ansicht eines
 * Worktrees kam (worktree-management/30, Q53); bei jeder anderen nichts.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreeDiff } from '../../composables/use-worktree-diff'
import { diffLabel } from '../../sessions/worktree-details'
import { useWorktreeFilesStore } from '../../stores/worktree-files'

const props = defineProps<{
  path: string
  /** Der Worktree neben dem Ordner, aus dem die Vorschau liest; ohne ihn eine Datei der Umgebung. */
  worktree?: string
}>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const files = useWorktreeFilesStore()
const worktreeDiff = useWorktreeDiff()
const target = computed(() =>
  files.diffOf(
    props.worktree === undefined
      ? { kind: 'file', path: props.path }
      : { kind: 'worktreeFile', path: props.path, worktree: props.worktree }
  )
)
</script>

<template>
  <button
    v-if="target"
    type="button"
    class="button quiet diff-of-file"
    :aria-label="diffLabel(target)"
    @click="worktreeDiff.open(target)"
  >
    {{ words.diff }}
  </button>
</template>
