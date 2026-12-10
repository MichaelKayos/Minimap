<script setup lang="ts">
/**
 * Die Rückfrage vor einem Start in einem Worktree, in dem schon eine Session
 * läuft (worktree-management/05, Spec Q12; `worktrees.busyQuestion`), wie bei
 * laufenden Ticket-Sessions: „Zur Session wechseln“ (vorgewählt, auch
 * Strg+Enter), „Trotzdem hier starten“, „Neuen Worktree“ und „Abbrechen“ (auch
 * Esc). Abbrechen startet nichts.
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useWorktreesStore, type WorktreeBusyQuestion } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'

const props = defineProps<{ question: WorktreeBusyQuestion }>()

const worktrees = useWorktreesStore()
const sessions = useSessionsStore()
const t = useMessages()
const words = computed(() => t.value.sessionDialogs.newSession.worktree.busy)

const session = computed(() => sessions.sessions?.find(({ id }) => id === props.question.sessionId))
/** „läuft · Titel“: das Statuswort immer ausgeschrieben. */
const sessionLine = computed(() =>
  [sessionStatusWord(session.value?.status), titleOf(session.value)].filter(Boolean).join(' · ')
)

function answer(kind: 'open' | 'here' | 'new' | 'cancel'): void {
  void worktrees.answerBusy(kind)
}
</script>

<template>
  <WorkflowDialog
    once
    class="worktree-busy"
    :title="words.title(worktreeName(question.path))"
    @close="answer('cancel')"
    @submit="answer('open')"
  >
    <dl class="busy-facts">
      <dt>{{ words.session }}</dt>
      <dd class="busy-session">{{ sessionLine }}</dd>
    </dl>
    <template #actions="{ keys, answer: once }">
      <button type="button" class="button quiet" @click="once(() => answer('cancel'))">
        {{ t.sessionDialogs.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button v-if="question.offersNew" type="button" class="button busy-new" @click="once(() => answer('new'))">
        <AppIcon name="branch" /> {{ words.newWorktree }}
      </button>
      <button type="button" class="button busy-here" @click="once(() => answer('here'))">
        <AppIcon name="play" /> {{ words.here }}
      </button>
      <button type="submit" class="button primary busy-open" autofocus>
        <AppIcon name="terminal" /> {{ words.open }} <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.busy-facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  margin: 0;
}

.busy-facts dt {
  color: var(--muted);
}

.busy-facts dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
