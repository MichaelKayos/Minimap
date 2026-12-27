<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import type { Inspection } from '../../../../shared/git/explore'
import { api } from '../../app/api'
import { useOpenFile } from '../../composables/use-open-file'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { reportError } from '../../errors/report-error'
import { latest } from '../../util/latest'
import GitCenterPaths from './GitCenterPaths.vue'
const props = defineProps<{ query: Inspection }>()
const openFile = useOpenFile()
const emit = defineEmits<{ open: [path: string] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const result = shallowRef<Awaited<ReturnType<typeof api.gitBar.inspect>>>()
const next = latest()
async function load() {
  const current = next()
  result.value = undefined
  try {
    const answer = await api.gitBar.inspect({ ...props.query })
    if (current()) result.value = answer
  } catch (error) {
    if (!current()) return
    reportError('Git-Vorschau lesen', error)
    result.value = { ok: false, reason: 'git' }
  }
}
watch(() => JSON.stringify(props.query), load, { immediate: true })
const text = computed(() => (result.value?.ok ? result.value.text : ''))
const isList = computed(() => props.query.kind === 'tree' || props.query.kind === 'ignored')
const error = computed(() =>
  props.query.kind === 'mergeBase' ? c.value.mergeBase + ' · ' + c.value.notAvailable : c.value.notAvailable
)
const content = computed(() => text.value || c.value.emptyResult)
const truncated = computed(() => result.value?.ok && result.value.truncated)
</script>
<template>
  <p v-if="!result" role="status">{{ messages.gitBar.loading }}</p>
  <p v-else-if="!result.ok" role="alert">
    {{ error }}
    <button class="button small" @click="load">{{ messages.gitBar.retry }}</button>
  </p>
  <small v-else-if="query.kind === 'mergeBase'" class="ancestor">{{ c.mergeBase }} · {{ text }}</small>
  <GitCenterPaths v-else-if="isList" :text="text" :ignored="query.kind === 'ignored'" @open="emit('open', $event)" />
  <pre v-else tabindex="0" :aria-label="c.file">{{ content }}</pre>
  <button v-if="result?.ok && result.entry" class="button small" @click="openFile(result.entry)">{{ c.edit }}</button>
  <p v-if="truncated" role="status">{{ c.truncated }}</p>
</template>
<style scoped>
pre {
  min-height: 0;
  flex: 1;
  overflow: auto;
}
.ancestor,
pre,
p {
  padding: 8px 12px;
  margin: 0;
}
pre {
  font: var(--text-s)/1.6 var(--mono);
  tab-size: 4;
  user-select: text;
}
</style>
