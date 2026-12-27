<script setup lang="ts">
/**
 * Die Rückfrage „Eintrag entfernen …“ bei „fehlt“ (worktree-management/11,
 * Q30, wie im Clickdummy `#dialog=prune`): Git kennt nur `worktree prune` für
 * alle verwaisten Einträge des Repos, darum nennt sie alle, die verschwinden,
 * und die Branches, die bleiben. Entfernt wird nur, was sie nannte; hat sich
 * die Liste geändert, sagt sie das.
 */
import { computed, onMounted, ref } from 'vue'
import type { RemoveEntriesReason } from '../../../../shared/git/worktree-cleanup'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { keptBranches } from '../../sessions/worktree-cleanup'
import { reportError } from '../../errors/report-error'
import { useWorktreeManagementStore } from '../../stores/worktree-management'
import WorktreeQuestionDialog from './WorktreeQuestionDialog.vue'

const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const store = useWorktreeManagementStore()
const words = computed(() => t.value.sidebar.worktreeList.removeEntryDialog)

const entries = ref<{ path: string; branch: string | null }[]>()
const failure = ref<RemoveEntriesReason>()
const running = ref(false)

const kept = computed(() => keptBranches(entries.value ?? []))
/** Unter den Angaben: der Grund, sonst ob sie gerade entfernt, noch liest oder nichts fand. */
const detail = computed(() => {
  if (failure.value) return words.value.failed[failure.value]
  if (running.value) return words.value.running
  if (!entries.value) return words.value.reading
  return entries.value.length ? undefined : words.value.none
})

onMounted(async () => {
  try {
    const read = await api.worktrees.removeEntriesPreview()
    if (read.ok) entries.value = read.entries
    else failure.value = read.reason
  } catch (error) {
    reportError('Rückfrage zu verwaisten Worktree-Einträgen lesen', error)
    failure.value = 'git'
  }
})

async function confirm(): Promise<void> {
  if (!entries.value?.length) return
  running.value = true
  failure.value = await store.confirmRemoveEntries(entries.value.map(({ path }) => path))
  running.value = false
}
</script>

<template>
  <WorktreeQuestionDialog
    :title="words.title(entries?.length || 1)"
    :confirm-label="words.confirm"
    :ready="!!entries?.length && !failure"
    :running="running"
    :detail="detail"
    :waiting="!failure && (running || !entries)"
    :failure="!!failure"
    @close="emit('close')"
    @confirm="confirm"
  >
    <dl v-if="entries?.length" class="facts">
      <dt>{{ words.missing }}</dt>
      <dd class="mono">
        <ul>
          <li v-for="entry in entries" :key="entry.path">{{ entry.path }}</li>
        </ul>
      </dd>
      <template v-if="kept.length">
        <dt>{{ words.kept }}</dt>
        <dd class="mono">
          <ul>
            <li v-for="branch in kept" :key="branch">{{ branch }}</li>
          </ul>
        </dd>
      </template>
    </dl>
  </WorktreeQuestionDialog>
</template>
