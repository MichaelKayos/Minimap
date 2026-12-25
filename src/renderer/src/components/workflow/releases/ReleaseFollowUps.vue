<script setup lang="ts">
/**
 * Der Reiter „Meldungen“ eines veröffentlichten Releases (D21, D27): was danach zu ihm gemeldet wurde, mit Typ und
 * Stand. „Meldung zuordnen …“ und das Entfernen zeigen erst den Diff (D8); von selbst kommt nichts dazu.
 */
import { computed, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import { focusRemaining } from '../../../util/focus-remaining'
import type { FollowUpsView } from '../../../workflow/release-follow-ups'
import FollowUpRow from './FollowUpRow.vue'
import './framed-list.css'

const props = defineProps<{ fileName: string; view: FollowUpsView }>()

const dialogs = useWorkflowDialogsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const list = useTemplateRef('list')
const addButton = useTemplateRef('addButton')

const assign = (): void => void dialogs.show({ kind: 'assign-follow-up', fileName: props.fileName })

/** Die Meldung, deren Entfernen gerade im Dialog steht, mit ihrer Stelle in der Liste. */
let removing: { ticket: string; at: number } | undefined
function remove(ticket: string, at: number): void {
  removing = { ticket, at }
  dialogs.show({ kind: 'remove-follow-up', fileName: props.fileName, ticket })
}

// Mit der Zeile verschwindet der Knopf, der den Fokus zurückbekäme. Der neue Stand der Datei kommt vor oder nach dem
// Schließen des Dialogs; erst wenn beides da ist, geht der Fokus weiter.
watch(
  [() => props.view.rows, () => dialogs.current],
  ([rows, dialog]) => {
    if (!removing || dialog || rows.some(({ id }) => id === removing?.ticket)) return
    const { at } = removing
    removing = undefined
    if (document.activeElement === document.body) focusRemaining(list.value, at, addButton.value)
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="release-follow-ups">
    <template v-if="view.rows.length">
      <p class="sum">{{ words.followUps.sum(view.open, view.rows.length) }}</p>
      <ul ref="list" class="framed-list rows">
        <li v-for="(row, at) in view.rows" :key="row.id">
          <FollowUpRow :row="row" @remove="remove(row.id, at)" />
        </li>
      </ul>
    </template>
    <p v-else class="sum none">{{ words.followUps.none }}</p>
    <button ref="addButton" type="button" class="button" @click="assign">{{ words.followUps.assign }} …</button>
  </div>
</template>

<style scoped>
.release-follow-ups {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.sum {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.none {
  color: var(--muted);
}
</style>
