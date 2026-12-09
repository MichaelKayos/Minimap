<script setup lang="ts">
/** Die Meldung des Boards, etwa nach einem abgelehnten Verschieben, mit ihrer Aktion und „Schließen“. Ohne Meldung nichts. */
import { useMessages } from '../../composables/use-i18n'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowStore } from '../../stores/workflow'

const workflow = useWorkflowStore()
const notices = useNoticesStore()
const t = useMessages()

function runAction(): void {
  workflow.boardNotice?.action?.run()
}
</script>

<template>
  <p
    v-if="workflow.boardNotice"
    class="notice board-notice result"
    :class="{ error: workflow.boardNotice.error }"
    @mouseenter="notices.hold('pointer', true)"
    @mouseleave="notices.hold('pointer', false)"
    @focusin="notices.hold('focus', true)"
    @focusout="notices.hold('focus', false)"
  >
    <span class="notice-text">{{ workflow.boardNotice.text }}</span>
    <button v-if="workflow.boardNotice.action" type="button" class="text-button notice-action" @click="runAction">
      {{ workflow.boardNotice.action.label }}
    </button>
    <button type="button" class="text-button dismiss" @click="workflow.dismissBoardNotice">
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
