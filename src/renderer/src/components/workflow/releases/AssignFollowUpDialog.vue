<script setup lang="ts">
/** „Meldung zuordnen …“ (D27): erst das Ticket suchen, dann der Diff. Schon zugeordnete stehen nicht zur Wahl. */
import { computed, ref, useTemplateRef } from 'vue'
import { writable } from '../../../../../shared/releases/change'
import { followUpChange } from '../../../../../shared/releases/follow-ups'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseSource } from '../../../composables/use-release-source'
import { useReleasesStore } from '../../../stores/releases'
import ReleaseStepsDialog from './ReleaseStepsDialog.vue'
import ReleaseTicketSearch from './ReleaseTicketSearch.vue'

const props = defineProps<{ fileName: string }>()
const emit = defineEmits<{ close: [] }>()

const releases = useReleasesStore()
const source = useReleaseSource()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const file = computed(() => releases.fileOf(props.fileName))
const assigned = computed(() => writable(file.value)?.release.followUps)
const ticket = ref<string>()
const search = useTemplateRef('search')
const reviewing = ref(false)
const write = computed(() => ({
  changes: ticket.value === undefined ? [] : followUpChange(file.value, { ticket: ticket.value, action: 'assign' })
}))

function showDiff(): void {
  if (search.value?.settle() && ticket.value !== undefined) reviewing.value = true
}
</script>

<template>
  <ReleaseStepsDialog
    v-model:reviewing="reviewing"
    :title="words.followUps.assign"
    :next="`${words.followUps.assign} …`"
    :ready="!!source"
    :write="write"
    keep-focus
    @review="showDiff"
    @close="emit('close')"
  >
    <div v-if="source" class="field">
      <span class="caption">{{ words.common.kind.ticket }}</span>
      <ReleaseTicketSearch ref="search" v-model="ticket" :source="source" :except="assigned" required />
    </div>
  </ReleaseStepsDialog>
</template>
