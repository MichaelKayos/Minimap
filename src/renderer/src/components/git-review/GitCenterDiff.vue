<script setup lang="ts">
import { watch, computed } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { api } from '../../app/api'
import { useDiffRead } from '../../composables/use-diff-read'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { reportError } from '../../errors/report-error'
import { shortHash } from '../../git-bar/commit-labels'
import DiffBody from '../ui/DiffBody.vue'
import GitCenterPartial from './GitCenterPartial.vue'
defineEmits<{ refresh: [] }>()
const props = defineProps<{ target: GitDiffTarget; base: string | undefined; unborn: boolean }>()
const t = useGitCenterMessages()
const { load, view, truncated, reason, answer } = useDiffRead(
  () => api.gitBar.diff(props.target),
  (error) => reportError('Diff im Kontrollzentrum lesen', error)
)
watch(() => props.target, load, { immediate: true })
const origin = computed(() => {
  const c = t.value.gitCenter
  const target = props.target
  if (target.kind === 'stash') return t.value.gitStashes.diffOrigin(target.index) + ' · ' + shortHash(target.hash)
  if (target.kind === 'commit')
    return (props.base ? shortHash(props.base) : c.emptyTree) + ' → ' + shortHash(target.hash)
  if (target.kind === 'staged') return (props.unborn ? c.emptyTree : c.head) + ' → ' + c.index
  if (target.kind === 'unstaged') return c.index + ' → ' + c.files
  return c.files
})
</script>
<template>
  <strong>{{ target.path }}</strong>
  <small>{{ origin }}</small>
  <GitCenterPartial
    v-if="answer && !truncated && (target.kind === 'staged' || target.kind === 'unstaged')"
    :target="target"
    :source="answer.patch"
    @refresh="$emit('refresh')"
  />
  <button v-if="reason" class="button small" @click="load">{{ t.gitBar.retry }}</button>
  <DiffBody
    :label="target.path"
    :view="view"
    :truncated="truncated"
    :failure="reason && t.gitBar.reasons[reason]"
    :words="t.gitBar.diff"
  />
</template>
<style scoped>
strong,
small {
  padding: 4px 12px;
  overflow-wrap: anywhere;
  font-family: var(--mono);
}
small {
  color: var(--muted);
}
</style>
