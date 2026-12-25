<script setup lang="ts">
/**
 * ＋ oder − in „Änderungen“ (git-integration/05, I10, I17): an einer Datei
 * merkt es sie ganz vor oder nimmt sie zurück, am Kopf von „Geändert“ und
 * „Vorgemerkt“ alle Dateien der Gruppe. Nie Teile einer Datei.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { stagePaths, unstagePaths } from '../../git-bar/commit-rules'
import type { GitFileRow } from '../../git-bar/file-rows'
import { useGitCommitStore } from '../../stores/git-commit'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ rows: GitFileRow[]; mode: 'stage' | 'unstage'; all?: boolean; resolve?: boolean }>()

const t = useMessages()
const commit = useGitCommitStore()
const label = computed(() => {
  const texts = t.value.gitCommit
  if (props.mode === 'stage') {
    if (props.resolve) return t.value.gitConflicts.resolve
    return props.all ? texts.stageAll : texts.stage
  }
  return props.all ? texts.unstageAll : texts.unstage
})

function run(): void {
  if (props.mode === 'stage') void commit.stage(stagePaths(props.rows))
  else void commit.unstage(unstagePaths(props.rows))
}
</script>

<template>
  <button
    type="button"
    class="icon-button stage-button"
    :class="mode"
    :aria-label="label"
    :title="label"
    :disabled="commit.busy"
    @click="run"
  >
    <AppIcon :name="mode === 'stage' ? 'plus' : 'minus'" />
  </button>
</template>

<style scoped>
.stage-button {
  width: 24px;
  height: 24px;
}

.stage-button .ui-icon {
  width: 14px;
  height: 14px;
}
</style>
