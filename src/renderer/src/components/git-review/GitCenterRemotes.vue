<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGitSyncStore } from '../../stores/git-sync'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useDialogsStore } from '../../stores/dialogs'
import { formatFetchedStand, remoteChoice } from '../../git-bar/sync-rules'
import type { ReferenceCatalog } from '../../git-bar/center-references'
import type { RemoteBranchInfo } from '../../../../shared/git/branches'

const props = defineProps<{ catalog: ReferenceCatalog; active: string; origin: RemoteBranchInfo[] }>()
defineEmits<{ browse: [ref: string] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const sync = useGitSyncStore()
const bar = useGitBarStore()
const actions = useGitActionsStore()
const dialogs = useDialogsStore()
const choice = ref('')
const selected = computed(() => {
  if (sync.remotes.includes(choice.value)) return choice.value
  const fallback = remoteChoice(sync.remotes)
  return fallback.kind === 'direct' ? fallback.remote : fallback.preferred
})
const groups = computed(() => {
  const subjects = new Map(props.origin.map((item) => ['origin/' + item.name, item.subject]))
  const remote = props.catalog.remote.map((row) => ({ ...row, subject: subjects.get(row.label) }))
  const tags = props.catalog.tags.map((row) => ({ ...row, subject: undefined }))
  return [
    { key: 'remote', title: c.value.remote, rows: remote },
    { key: 'tags', title: c.value.tags, rows: tags }
  ]
})
const busy = computed(() => !!actions.running)
const fetched = computed(() => formatFetchedStand(sync.fetchedAt))
function changeSource(event: Event) {
  if (event.target instanceof HTMLSelectElement) choice.value = event.target.value
}
async function fetchFrom(unshallow: boolean) {
  const remote = selected.value
  if (
    unshallow &&
    !(await dialogs.confirm({
      title: c.value.complete,
      body: c.value.completeHint(remote),
      action: c.value.complete,
      preferCancel: true
    }))
  )
    return
  if (!sync.remotes.includes(remote) || busy.value) return
  if (!bar.open) bar.toggle()
  if (bar.open) await sync.fetch({ remote, unshallow })
}
</script>
<template>
  <details v-for="group in groups" :key="group.key" class="refs">
    <summary>{{ group.title }} · {{ group.rows.length }}</summary>
    <div v-if="group.key === 'remote' && sync.remotes.length" class="remote-tools">
      <small>{{ fetched }}</small>
      <div class="remote-source">
        <select :aria-label="c.source" :value="selected" @change="changeSource">
          <option v-for="name in sync.remotes" :key="name" :value="name">{{ name }}</option>
        </select>
        <button class="button small" :disabled="busy" @click="fetchFrom(false)">{{ messages.gitSync.fetch }}</button>
      </div>
      <button v-if="sync.shallow" class="button small" :disabled="busy" @click="fetchFrom(true)">
        {{ c.complete }}
      </button>
    </div>
    <button
      v-for="row in group.rows"
      :key="row.ref"
      class="row"
      :aria-current="row.ref === active"
      @click="$emit('browse', row.ref)"
    >
      <bdi>{{ row.label }}</bdi><small v-if="row.subject">{{ row.subject }}</small>
    </button>
  </details>
</template>
<style scoped>
.remote-tools {
  display: grid;
  gap: 6px;
  padding: 4px 12px 10px;
}
.remote-source {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
select {
  min-width: 60px;
  flex: 1;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  padding: 4px;
  font: inherit;
}
</style>
