<script setup lang="ts">
/**
 * Die Rückfrage „Aufräumen“ (worktree-management/11, Q18, Q25, wie im
 * Clickdummy): Ordner, Branch, die Sessions, die sich danach nicht mehr
 * fortsetzen lassen, und die ignorierten Dateien, die verloren gehen.
 * Scheitert ein Schritt, bleibt sie offen und nennt den Grund, bei einem Nein
 * von Git dazu dessen erste Zeile. Freie Sessions stehen unter „Wird beendet“;
 * nur sie beendet der Hauptprozess (worktree-management/18, Q38). Nach dem
 * Zeitlimit heißt der Knopf „Erneut versuchen“, nach `branch-kept`
 * „Branch löschen …“, das zur Rückfrage für `branch -d` wird; sonst geht ein
 * neuer Versuch erst nach neuem Öffnen. Mit `keepsBranch` dieselbe Rückfrage
 * für „Worktree entfernen …“ (worktree-management/17, Q36): der Branch steht
 * unter „Bleibt“.
 */
import { computed, onMounted, ref } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { endingSessions, ignoredPreview, lostSessions, nextStep } from '../../sessions/worktree-cleanup'
import { titleOf } from '../../sessions/status'
import { reportError } from '../../errors/report-error'
import { useSessionsStore } from '../../stores/sessions'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeQuestionDialog from './WorktreeQuestionDialog.vue'

const props = defineProps<{ path: string; keepsBranch?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const store = useWorktreesStore()
const sessions = useSessionsStore()
const words = computed(() =>
  props.keepsBranch ? t.value.sidebar.worktreeList.removeWorktreeDialog : t.value.sidebar.worktreeList.cleanUpDialog
)

const preview = ref<{ branch: string | null; ignored: string[] }>()
/** Der Grund als Text, in den Worten der jeweiligen Rückfrage. */
const failure = ref<string>()
/** Der Grund selbst: Er sagt, was der Knopf danach tut (`nextStep`). */
const reason = ref<string>()
/** Nach `branch-kept` und „Branch löschen …“: die Rückfrage für `branch -d` (worktree-management/18). */
const deletingBranch = ref(false)
const deleteWords = computed(() => t.value.sidebar.worktreeList.deleteBranchDialog)
/** Git's erste Zeile, wenn es das Entfernen verweigerte (worktree-management/17). */
const gitMessage = ref<string>()
const running = ref(false)

const lost = computed(() => lostSessions(sessions.sessions, props.path))
/** Ordner und Branch; beim Löschen des Branches nur der Branch (worktree-management/18). */
const pathFacts = computed(() => {
  const branch = preview.value?.branch
  if (deletingBranch.value) return [{ label: deleteWords.value.branch, value: branch ?? '' }]
  const folder = { label: words.value.folder, value: props.path }
  return branch ? [folder, { label: words.value.branch, value: branch }] : [folder]
})
/** „Wird beendet“ (freie Sessions, Q38) und „Nicht mehr fortsetzbar“, je nur mit Sessions; nicht beim Löschen des Branches. */
const sessionFacts = computed(() =>
  deletingBranch.value
    ? []
    : [
        { label: words.value.ending, titles: ending.value.map(titleOf) },
        { label: words.value.sessions, titles: lost.value }
      ].filter(({ titles }) => titles.length > 0)
)
/** Freie Sessions, die vor dem Aufräumen enden (Q38); ihre IDs gehen mit der Bestätigung mit. */
const ending = computed(() => endingSessions(sessions.sessions ?? [], props.path))
const step = computed(() => nextStep(reason.value, !!props.keepsBranch, preview.value?.branch))
const title = computed(() =>
  deletingBranch.value
    ? deleteWords.value.title(preview.value?.branch ?? '')
    : words.value.title(worktreeName(props.path))
)
const confirmLabel = computed(() => {
  if (deletingBranch.value) return deleteWords.value.confirm
  if (step.value === 'retry') return words.value.retry
  return step.value === 'delete-branch' ? t.value.sidebar.worktreeList.cleanUpDialog.deleteBranch : words.value.confirm
})
/** Darf der Knopf jetzt? Nach dem Lesen; nach einem Grund nur, wenn es einen nächsten Schritt gibt. */
const ready = computed(() => !!preview.value && (step.value !== 'none' || (deletingBranch.value && !failure.value)))
const ignored = computed(() => ignoredPreview(deletingBranch.value ? [] : (preview.value?.ignored ?? [])))
/** Unter den Angaben: der Grund, sonst ob sie gerade aufräumt oder noch liest. */
const detail = computed(() => {
  if (failure.value) return failure.value
  if (running.value) return deletingBranch.value ? deleteWords.value.running : words.value.running
  return preview.value ? undefined : words.value.reading
})
/** Solange Git arbeitet, dreht sich die Anzeige neben dem Wort. */
const waiting = computed(() => !failure.value && (running.value || !preview.value))

onMounted(async () => {
  try {
    const read = await api.git.cleanUpPreview({ path: props.path })
    if (read.ok) preview.value = read
    else failure.value = words.value.failed[read.reason]
  } catch (error) {
    reportError('Rückfrage zum Aufräumen lesen', error)
    failure.value = words.value.failed.git
  }
})

/** Zeigt, wie ein Schritt ausging: nichts (erledigt) oder den Grund mit Git's erster Zeile. */
function show(refused: { reason: string; gitMessage?: string | undefined } | undefined, text: string | undefined) {
  reason.value = refused?.reason
  failure.value = text
  gitMessage.value = refused?.gitMessage
}

async function confirm(): Promise<void> {
  if (step.value === 'delete-branch' && !deletingBranch.value) {
    deletingBranch.value = true
    return show(undefined, undefined)
  }
  running.value = true
  await runStep()
  running.value = false
}

/** Der Schritt der Rückfrage: Branch löschen, nur den Ordner entfernen oder aufräumen; freie Sessions beendet der Hauptprozess vorher. */
async function runStep(): Promise<void> {
  const end = ending.value.map(({ id }) => id)
  const list = t.value.sidebar.worktreeList
  if (deletingBranch.value) {
    const refused = await store.deleteKeptBranch(props.path, preview.value?.branch ?? '')
    return show(refused, refused && list.deleteBranchDialog.failed[refused.reason])
  }
  if (props.keepsBranch) {
    const refused = await store.confirmRemoveWorktree(props.path, end)
    return show(refused, refused && list.removeWorktreeDialog.failed[refused.reason])
  }
  const refused = await store.confirmCleanUp(props.path, end)
  show(refused, refused && list.cleanUpDialog.failed[refused.reason])
}
</script>

<template>
  <WorktreeQuestionDialog
    :title="title"
    :confirm-label="confirmLabel"
    :ready="ready"
    :running="running"
    :detail="detail"
    :waiting="waiting"
    :failure="!!failure"
    :git-message="gitMessage"
    @close="emit('close')"
    @confirm="confirm"
  >
    <dl class="facts">
      <template v-for="fact in pathFacts" :key="fact.label">
        <dt>{{ fact.label }}</dt>
        <dd class="mono">{{ fact.value }}</dd>
      </template>
      <template v-for="fact in sessionFacts" :key="fact.label">
        <dt>{{ fact.label }}</dt>
        <dd>
          <ul class="sessions">
            <li v-for="(title, index) in fact.titles" :key="index">{{ title }}</li>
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
