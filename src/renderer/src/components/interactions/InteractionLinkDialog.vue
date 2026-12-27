<script setup lang="ts">
/**
 * „Mit Ticket oder Feature verknüpfen“ für eine Entscheidung (agent-driven-interactions/19, Q44): je laufendem
 * Feature das Feature selbst und seine offenen Tickets, ohne die, mit denen sie schon verknüpft ist
 * (`linkChoices`). Ein Klick verknüpft; Strg+Enter im Filter nimmt den ersten Treffer. Gespeichert wird in den
 * App-Daten, nie im Ticket.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { InteractionLink, LinkTarget } from '../../../../shared/interactions/links'
import { useMessages } from '../../composables/use-i18n'
import { linkChoices } from '../../interactions/board-links'
import { useInteractionLinksStore } from '../../stores/interaction-links'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { anyLinkable, firstLinkable } from '../../workflow/link-ticket'
import LinkGroupList from '../workflow/LinkGroupList.vue'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'

const props = defineProps<{ item: FrameItem; links: readonly InteractionLink[] }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const board = useWorkflowStateStore()
const store = useInteractionLinksStore()
const query = ref('')

const groups = computed(() => linkChoices(board.features, board.tickets, props.links, query.value))
const anyOpen = computed(() => anyLinkable(board.features))

async function link(target: LinkTarget): Promise<void> {
  if (await store.set(props.item.interactionId, target, true)) emit('close')
}

function linkFirst(): void {
  const first = firstLinkable(groups.value)
  if (first?.kind === 'feature') void link({ kind: 'feature', feature: first.id })
  else if (first) void link({ kind: 'ticket', path: first.path })
}
</script>

<template>
  <WorkflowDialog
    :title="t.interactions.links.pickTitle"
    :busy="store.saving !== undefined"
    @close="emit('close')"
    @submit="linkFirst"
  >
    <p v-if="store.failed === item.interactionId" class="failed" role="status">{{ t.interactions.links.failed }}</p>
    <LinkGroupList
      v-model:query="query"
      :groups="groups"
      :any-open="anyOpen"
      :busy="store.saving !== undefined"
      @feature="(feature) => link({ kind: 'feature', feature })"
      @ticket="(path) => link({ kind: 'ticket', path })"
    />
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.interactions.links.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.failed {
  margin: 0;
}
</style>
