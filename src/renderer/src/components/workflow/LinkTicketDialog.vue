<script setup lang="ts">
/**
 * „Mit Ticket oder Feature verknüpfen“: je Feature dieses Ordners das Feature
 * selbst (sessions/54) und seine offenen Tickets. Ein Klick verknüpft; Enter
 * im Filter nimmt den ersten Treffer. Hängt die Session schon, heißt der
 * Dialog „Verknüpfung ändern“, nennt die jetzige und bietet „Verknüpfung
 * lösen“; ein Klick hängt dann um (sessions/55). Die Spalte eines Tickets
 * bleibt (`writes.relinkSession`).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { anyLinkable, firstLinkable, linkGroups, sessionOwners } from '../../workflow/link-ticket'
import { featureTitle } from '../../workflow/ticket-view'
import type { BoardLink } from '../../sessions/dialog-preset'
import WorkflowDialog from './WorkflowDialog.vue'
import LinkGroupList from './LinkGroupList.vue'
import type { SessionId } from '../../../../shared/brands'

const props = defineProps<{ sessionId: SessionId }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const t = useMessages()
const query = ref('')
const busy = ref(false)

/** Je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen Tickets nach Nummer. */
const groups = computed(() => linkGroups(board.features, board.tickets, props.sessionId, query.value))
const anyOpen = computed(() => anyLinkable(board.features))

/** Wo die Session jetzt hängt, als „Alpha #02“ oder „Alpha“. */
const current = computed(() =>
  sessionOwners(writes.linkIdsOf(props.sessionId), board.tickets, board.features).map((owner) => {
    if ('feature' in owner) return featureTitle(board.features, owner.feature)
    const found = board.tickets.find(({ path }) => path === owner.path)
    return found ? `${featureTitle(board.features, found.feature)} #${found.number}` : owner.path
  })
)

async function linkWith(write: () => Promise<boolean>): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    await write()
  } finally {
    busy.value = false
    emit('close')
  }
}

const relink = (target?: BoardLink): Promise<void> => linkWith(() => writes.relinkSession(props.sessionId, target))
const link = (path: string): Promise<void> => relink({ path })
const linkFeature = (id: string): Promise<void> => relink({ feature: id })

function linkFirst(): void {
  const first = firstLinkable(groups.value)
  if (first?.kind === 'feature') void linkFeature(first.id)
  else if (first) void link(first.path)
}
</script>

<template>
  <WorkflowDialog
    :title="current.length ? t.workflow.links.changeTitle : t.workflow.links.pickTitle"
    @close="emit('close')"
    @submit="linkFirst"
  >
    <p v-if="current.length" class="current">{{ t.workflow.links.current(current.join(', ')) }}</p>
    <p class="hint">{{ t.workflow.links.pickHint }}</p>
    <LinkGroupList
      v-model:query="query"
      :groups="groups"
      :any-open="anyOpen"
      :busy="busy"
      status
      @feature="linkFeature"
      @ticket="link"
    />
    <template #actions>
      <button v-if="current.length" type="button" class="button quiet unlink" :disabled="busy" @click="relink()">
        {{ t.workflow.links.unlink }}
      </button>
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.current {
  margin: 0;
}

.unlink {
  margin-right: auto;
}
</style>
