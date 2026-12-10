<script setup lang="ts">
/**
 * Der Tooltip einer Session im Session-Baum (sessions/42): Titel, Status, worauf
 * sie wartet, Subagents und die letzte Nachricht. Wo er steht und wann er kommt,
 * entscheidet SessionTree.vue; `height()` braucht es, um ihn im Fenster zu halten.
 */
import { useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import type { TreeNode } from '../../sessions/session-tree'
import { sessionStatusWord, statusClass, waitingWord } from '../../sessions/status'

defineProps<{ node: Extract<TreeNode<Session>, { kind: 'session' }>; top: number; left: number }>()

const t = useMessages()
const box = useTemplateRef('box')

defineExpose({ height: (): number | undefined => box.value?.offsetHeight })
</script>

<template>
  <div id="session-tree-tip" ref="box" class="tip" role="tooltip" :style="{ top: `${top}px`, left: `${left}px` }">
    <strong>{{ node.title }}</strong>
    <span>
      <span :class="statusClass(node.session.status)" class="status-word">{{
        sessionStatusWord(node.session.status)
      }}</span>
      <template v-if="waitingWord(node.session)"> · {{ waitingWord(node.session) }}</template>
      <template v-if="node.session.subagents?.length">
        · {{ t.sidebar.subagents(node.session.subagents.length) }}</template
      >
    </span>
    <span v-if="node.session.lastMessage" class="last">„{{ node.session.lastMessage }}“</span>
    <span class="hint">{{ t.sidebar.tipHint }}</span>
  </div>
</template>

<style scoped>
.tip {
  position: fixed;
  -webkit-app-region: no-drag;
  z-index: 55;
  display: grid;
  gap: 2px;
  max-width: 320px;
  padding: 8px 10px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  font-size: var(--text-s);
  /* Lange Titel ohne Leerzeichen brechen um, statt herauszuragen. */
  overflow-wrap: anywhere;
  pointer-events: none;
}

.tip strong {
  color: var(--text);
  font-weight: 600;
}

.tip .last {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--text);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.tip .hint {
  margin-top: 4px;
}
</style>
