<script setup lang="ts">
/**
 * Der Diff vor dem Entfernen einer Meldung (D8, D27). Schreibt nur `follow_ups`, das einzige Feld, das ein
 * veröffentlichtes Release noch nimmt (Festlegung 12).
 */
import { computed } from 'vue'
import { followUpChange } from '../../../../../shared/releases/follow-ups'
import { useMessages } from '../../../composables/use-i18n'
import { useReleaseSource } from '../../../composables/use-release-source'
import { useReleasesStore } from '../../../stores/releases'
import { chosenLabel } from '../../../workflow/release-tickets'
import ReleaseDiffDialog from './ReleaseDiffDialog.vue'

const props = defineProps<{
  fileName: string
  /** `<bereich>/NN`. */
  ticket: string
}>()
const emit = defineEmits<{ close: [] }>()

const releases = useReleasesStore()
const source = useReleaseSource()
const t = useMessages()

const title = computed(() =>
  t.value.workflow.releases.common.remove(source.value ? chosenLabel(props.ticket, source.value) : props.ticket)
)
const write = computed(() => ({
  changes: followUpChange(releases.fileOf(props.fileName), { ticket: props.ticket, action: 'remove' })
}))
</script>

<template>
  <ReleaseDiffDialog :write="write" :title="title" @close="emit('close')" />
</template>
