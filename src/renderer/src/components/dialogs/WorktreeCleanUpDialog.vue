<script setup lang="ts">
/**
 * Die Rückfrage „Aufräumen“ (worktree-management/11, Q18, Q25, wie im
 * Clickdummy): Ordner, Branch, die Sessions, die sich danach nicht mehr
 * fortsetzen lassen, und die ignorierten Dateien, die verloren gehen.
 * Scheitert ein Schritt, bleibt sie offen und nennt den Grund; erneut
 * versuchen geht erst nach neuem Öffnen.
 */
import { computed, onMounted, ref } from 'vue'
import type { CleanUpReason } from '../../../../shared/git/worktree-cleanup'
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
const words = computed(() => t.value.sidebar.worktreeList.cleanUpDialog)

const preview = ref<{ branch: string | null; ignored: string[] }>()
const failure = ref<CleanUpReason>()
/** Git's erste Zeile, wenn es das Entfernen verweigerte (worktree-management/17). */
const gitMessage = ref<string>()
const running = ref(false)

const lost = computed(() => lostSessions(sessions.sessions, props.path))
const ignored = computed(() => ignoredPreview(preview.value?.ignored ?? []))
/** Unter den Angaben: der Grund, sonst ob sie gerade aufräumt oder noch liest. */
const detail = computed(() => {
  if (failure.value) return words.value.failed[failure.value]
  if (running.value) return words.value.running
  return preview.value ? undefined : words.value.reading
})
/** Solange Git arbeitet, dreht sich die Anzeige neben dem Wort. */
const waiting = computed(() => !failure.value && (running.value || !preview.value))

onMounted(async () => {
  try {
    const read = await api.git.cleanUpPreview({ path: props.path })
    if (read.ok) preview.value = read
    else failure.value = read.reason
  } catch (error) {
    reportError('Rückfrage zum Aufräumen lesen', error)
    failure.value = 'git'
  }
})

async function confirm(): Promise<void> {
  running.value = true
  const refused = await store.confirmCleanUp(props.path)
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
    :waiting="waiting"
    :failure="!!failure"
    :git-message="gitMessage"
    @close="emit('close')"
    @confirm="confirm"
  >
    <dl class="facts">
      <dt>{{ words.folder }}</dt>
      <dd class="mono">{{ path }}</dd>
      <template v-if="preview?.branch">
        <dt>{{ words.branch }}</dt>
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
