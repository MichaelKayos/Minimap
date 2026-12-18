<script setup lang="ts">
/**
 * Der Titel einer Zeile im Session-Baum ohne Session und Shell (`SessionTreeRow.vue`):
 * ein Ticket mit Feature, Nummer und Titel, „n beendet“ oder der Name einer Überschrift.
 * Ein Klick auf den Titel eines Tickets öffnet das Ticket statt die Zeile auf- oder
 * zuzuklappen.
 */
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import type { TreeNode } from '../../sessions/session-tree'

const props = defineProps<{ node: TreeNode<Session> }>()
const emit = defineEmits<{ 'open-ticket': [path: string] }>()

const t = useMessages()

function ticketClicked(event: MouseEvent): void {
  if (props.node.kind !== 'ticket') return
  event.stopPropagation()
  emit('open-ticket', props.node.ticket.path)
}
</script>

<template>
  <template v-if="node.kind === 'ticket'">
    <template v-if="node.featureTitle">{{ node.featureTitle }} › </template>
    <span class="number">{{ node.ticket.number }}</span>
    {{ ' ' }}<span class="ticket-title" @click="ticketClicked">{{ node.ticket.title }}</span>
  </template>
  <template v-else-if="node.kind === 'fold'">{{ t.sidebar.ended(node.children.length) }}</template>
  <template v-else>{{ node.title }}</template>
</template>

<style scoped>
.number {
  color: var(--hidden);
  font-family: var(--mono);
  font-weight: 400;
}

.ticket-title:hover {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
