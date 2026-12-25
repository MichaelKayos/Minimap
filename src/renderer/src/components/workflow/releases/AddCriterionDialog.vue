<script setup lang="ts">
/** „Kriterium hinzufügen …“ (D23): Titel und wahlweise ein Ticket. Geschrieben wird erst nach dem Diff der Seite (D8). */
import { computed, ref, useTemplateRef } from 'vue'
import { withCriterion } from '../../../../../shared/releases/criteria'
import { plannable } from '../../../../../shared/releases/planning'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseSource } from '../../../composables/use-release-source'
import { useReleaseEditsStore } from '../../../stores/release-edits'
import { useReleasesStore } from '../../../stores/releases'
import WorkflowDialog from '../WorkflowDialog.vue'
import ReleaseTicketSearch from './ReleaseTicketSearch.vue'

const props = defineProps<{ fileName: string }>()
const emit = defineEmits<{ close: [] }>()

const releases = useReleasesStore()
const edits = useReleaseEditsStore()
const source = useReleaseSource()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const title = ref('')
const ticket = ref<string>()
const search = useTemplateRef('search')
/** Nur ein offenes Release nimmt Kriterien auf (D9). */
const release = computed(() => plannable(releases.fileOf(props.fileName))?.release)
const ready = computed(() => !!release.value && !!title.value.trim())

function submit(): void {
  // Eine Suche ohne Treffer bleibt stehen: Sonst käme das Kriterium still ohne Ticket in die Liste.
  if (search.value?.settle() === false || !release.value || !ready.value) return
  const name = title.value.trim()
  const added = ticket.value === undefined ? { title: name, done: false } : { title: name, ticket: ticket.value }
  const criteria = edits.criteriaOf(props.fileName, release.value)
  edits.editCriteria(props.fileName, withCriterion(criteria, added), release.value)
  emit('close')
}
</script>

<template>
  <WorkflowDialog :title="words.criteria.add" keep-focus return-focus @close="emit('close')" @submit="submit">
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.name }}</span>
      <input v-model="title" type="text" maxlength="200" required autofocus />
    </label>
    <div v-if="source" class="field">
      <span class="caption">{{ words.common.kind.ticket }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <ReleaseTicketSearch ref="search" v-model="ticket" :source="source" />
    </div>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button primary" :disabled="!ready">
        {{ words.criteria.add }} <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>
