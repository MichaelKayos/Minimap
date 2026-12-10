<script setup lang="ts">
/**
 * Die Rückfrage vor einem Start in einem Worktree, in dem schon eine Session
 * läuft (worktree-management/05, Spec Q12; `worktrees.busyQuestion`), wie bei
 * laufenden Ticket-Sessions: „Zur Session wechseln“ (vorgewählt, auch
 * Strg+Enter), „Trotzdem hier starten“, „Neuen Worktree“ und „Abbrechen“ (auch
 * Esc). Abbrechen startet nichts. Darüber die Session mit farbigem Statuswort
 * und der Worktree mit seinem Zustand, wie im Clickdummy (`#dialog=busy`).
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import { worktreeStateWord } from '../../sessions/worktree-facts'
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
const statusWord = computed(() => sessionStatusWord(session.value?.status))
const title = computed(() => titleOf(session.value))
/** Der Zustand des Worktrees als Wort, etwa „2 Commits voraus“; leer, solange er nicht feststeht. */
const state = computed(() =>
  worktreeStateWord(worktrees.worktrees.find(({ path }) => path === props.question.path)?.state)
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
      <dd class="busy-session">
        <span class="status-word" :class="statusClass(session?.status)">{{ statusWord }}</span>
        <span v-if="statusWord && title" class="sep" aria-hidden="true">·</span>
        <span v-if="title">{{ title }}</span>
      </dd>
      <dt>{{ t.sessionDialogs.newSession.worktree.label }}</dt>
      <dd class="busy-worktree">
        <AppIcon name="branch" />
        <bdi class="worktree-name">{{ worktreeName(question.path) }}</bdi>
        <span v-if="state" class="sep" aria-hidden="true">·</span>
        <span v-if="state">{{ state }}</span>
      </dd>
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

/* Bis zu vier Antworten in einer Zeile: breiter als die übrigen Rückfragen. */
.worktree-busy {
  width: min(780px, calc(100vw - 24px));
}

/* „·“ zwischen den Angaben, wie in der Kopfzeile der Session. */
.sep {
  margin-inline: 6px;
  color: var(--muted);
}

.busy-worktree svg {
  width: 13px;
  height: 13px;
  margin-inline-end: 5px;
  color: var(--hidden);
  vertical-align: -1px;
}

.worktree-name {
  font-family: var(--mono);
  font-weight: 600;
}
</style>
