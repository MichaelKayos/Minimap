<script setup lang="ts">
/**
 * Die Rückfrage „Worktree entfernen …“ (worktree-management/17, Q36): Ordner,
 * der Branch unter „Bleibt“, die Sessions, die sich danach nicht mehr
 * fortsetzen lassen, und die ignorierten Dateien, die verloren gehen; gelesen
 * wie beim Aufräumen (`cleanUpPreview`). Scheitert es, bleibt sie offen und
 * nennt den Grund, bei einem Nein von Git dazu dessen erste Zeile.
 */
import { computed, onMounted, ref } from 'vue'
import type { RemoveWorktreeReason } from '../../../../shared/git/worktree-remove'
import { worktreeName } from '../../../../shared/git/worktrees'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { ignoredPreview, lostSessions } from '../../sessions/worktree-cleanup'
import { reportError } from '../../errors/report-error'
import { useSessionsStore } from '../../stores/sessions'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeQuestionDialog from './WorktreeQuestionDialog.vue'

const props = defineProps<{ path: string }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const words = computed(() => t.value.sidebar.worktreeList.removeWorktreeDialog)

const preview = ref<{ branch: string | null; ignored: string[] }>()
const failure = ref<RemoveWorktreeReason>()
const gitMessage = ref<string>()
const running = ref(false)

const lost = computed(() => lostSessions(sessions.sessions, props.path))
const ignored = computed(() => ignoredPreview(preview.value?.ignored ?? []))
/** Unter den Angaben: der Grund, sonst ob sie gerade entfernt oder noch liest. */
const detail = computed(() => {
  if (failure.value) return words.value.failed[failure.value]
  if (running.value) return words.value.running
  return preview.value ? undefined : words.value.reading
})

onMounted(async () => {
  try {
    const read = await api.git.cleanUpPreview({ path: props.path })
    if (read.ok) preview.value = read
    else failure.value = read.reason
  } catch (error) {
    reportError('Rückfrage zum Entfernen eines Worktrees lesen', error)
    failure.value = 'git'
  }
})

async function confirm(): Promise<void> {
  running.value = true
  const refused = await store.confirmRemoveWorktree(props.path)
  failure.value = refused?.reason
  gitMessage.value = refused?.gitMessage
  running.value = false
}
</script>

<template>
  <WorktreeQuestionDialog
    :title="words.title(worktreeName(path))"
    :confirm-label="words.confirm"
    :ready="!!preview && !failure"
    :running="running"
    :detail="detail"
    :waiting="!failure && (running || !preview)"
    :failure="!!failure"
    :git-message="gitMessage"
    @close="emit('close')"
    @confirm="confirm"
  >
    <dl class="facts">
      <dt>{{ words.folder }}</dt>
      <dd class="mono">{{ path }}</dd>
      <template v-if="preview?.branch">
        <dt>{{ words.kept }}</dt>
        <dd class="mono">{{ preview.branch }}</dd>
      </template>
      <template v-if="lost.length">
        <dt>{{ words.sessions }}</dt>
        <dd>
          <ul class="sessions">
            <li v-for="(title, index) in lost" :key="index">{{ title }}</li>
          </ul>
        </dd>
      </template>
      <template v-if="ignored.shown.length">
        <dt>{{ words.ignored }}</dt>
        <dd class="mono">
          <ul class="ignored">
            <li v-for="file in ignored.shown" :key="file">{{ file }}</li>
            <li v-if="ignored.more" class="more">{{ words.moreIgnored(ignored.more) }}</li>
          </ul>
        </dd>
      </template>
    </dl>
  </WorktreeQuestionDialog>
</template>

<style scoped>
.more {
  color: var(--muted);
  font-family: var(--sans);
}
</style>
