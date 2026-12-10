<script setup lang="ts">
/** Die Meldung des Boards, etwa nach einem abgelehnten Verschieben, mit ihrer Aktion und „Schließen“. Ohne Meldung nichts. */
import { useMessages } from '../../composables/use-i18n'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'

const boardNotices = useWorkflowNoticesStore()
const notices = useNoticesStore()
const t = useMessages()

function runAction(): void {
  boardNotices.boardNotice?.action?.run()
}
</script>

<template>
  <p
    v-if="boardNotices.boardNotice"
    class="notice board-notice result"
    :class="{ error: boardNotices.boardNotice.error }"
    @mouseenter="notices.hold('pointer', true)"
    @mouseleave="notices.hold('pointer', false)"
    @focusin="notices.hold('focus', true)"
    @focusout="notices.hold('focus', false)"
  >
    <span class="notice-text">{{ boardNotices.boardNotice.text }}</span>
    <button v-if="boardNotices.boardNotice.action" type="button" class="text-button notice-action" @click="runAction">
      {{ boardNotices.boardNotice.action.label }}
    </button>
    <button type="button" class="text-button dismiss" @click="boardNotices.dismissBoardNotice">
      {{ t.workflow.board.closeNotice }}
    </button>
  </p>
</template>

<style scoped>
.board-page .board-notice.result .dismiss {
  color: var(--muted);
}

.board-page .board-notice.result .notice-action {
  color: var(--accent);
  font-weight: 600;
}

.board-page .board-notice.result .notice-action:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
