<script setup lang="ts">
/**
 * Der Tooltip einer Zeile im Session-Baum (sessions/42), einer für alle Arten:
 * - Session: Titel, Status, worauf sie wartet, Subagents und die letzte Nachricht.
 * - Überschrift: der volle Titel und je Status darunter Zahl und Wort, in seiner Farbe.
 * - Shell: Titel und Zustand als Wort (`shellWord`), ohne Erklärtext (Entscheidung 20).
 * Wo er steht und wann er kommt, entscheidet SessionTree.vue; `height()` braucht es,
 * um ihn im Fenster zu halten.
 */
import { computed, useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { descendantActivityCounts, groupActivityCounts, type TreeNode } from '../../sessions/session-tree'
import { sessionStatusWord, statusClass, waitingWord } from '../../sessions/status'

/** Jede Zeile außer „n beendet“. */
type TipNode = Exclude<TreeNode<Session>, { kind: 'fold' }>

const props = defineProps<{ node: TipNode; top: number; left: number; shellWord?: string | undefined }>()

const t = useMessages()
const box = useTemplateRef('box')

/** Der volle Text einer Überschrift, auch wenn die Zeile ihn kürzt. */
const headingText = computed(() => {
  const { node } = props
  if (node.kind === 'session' || node.kind === 'shell') return undefined
  if (node.kind !== 'ticket') return node.title
  const text = `${node.ticket.number} ${node.ticket.title}`
  return node.featureTitle ? `${node.featureTitle} › ${text}` : text
})

/**
 * Zahl und Wort je Status, in seiner Farbe: bei einer Überschrift alles darunter, bei einer
 * Session nur ihre Nachkommen („darunter 1 braucht dich“), bei einer Shell nichts.
 */
const activity = computed(() => {
  const { node } = props
  if (node.kind === 'shell') return []
  const counts = node.kind === 'session' ? descendantActivityCounts(node) : groupActivityCounts(node)
  return counts.map(({ status, count }) => ({
    status,
    text:
      status === 'needs-you'
        ? t.value.sidebar.needsYou(count)
        : `${count} ${t.value.status.sessionCount[status](count)}`
  }))
})

defineExpose({ height: (): number | undefined => box.value?.offsetHeight })
</script>

<template>
  <div id="session-tree-tip" ref="box" class="tip" role="tooltip" :style="{ top: `${top}px`, left: `${left}px` }">
    <template v-if="node.kind === 'session'">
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
      <span v-if="activity.length">
        {{ t.sidebar.beneath }}
        <template v-for="(part, index) in activity" :key="part.status"
          ><template v-if="index"> · </template
          ><span :class="statusClass(part.status)" class="status-word">{{ part.text }}</span></template
        >
      </span>
      <span v-if="node.session.lastMessage" class="last">„{{ node.session.lastMessage }}“</span>
    </template>
    <template v-else-if="node.kind === 'shell'">
      <strong>{{ node.title }}</strong>
      <span v-if="shellWord">{{ shellWord }}</span>
    </template>
    <template v-else>
      <strong>{{ headingText }}</strong>
      <span v-if="activity.length">
        <template v-for="(part, index) in activity" :key="part.status"
          ><template v-if="index"> · </template
          ><span :class="statusClass(part.status)" class="status-word">{{ part.text }}</span></template
        >
      </span>
    </template>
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
</style>
