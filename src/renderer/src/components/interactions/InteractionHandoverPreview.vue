<script setup lang="ts">
/** Die Vorschau einer Übergabe (agent-driven-interactions/21): Ziel, Fassung, Rechte, endende Freigaben, offene Zustellungen. */
import { computed } from 'vue'
import type { HandoverPreview } from '../../../../shared/interactions/handover-preview'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ preview: HandoverPreview }>()

const t = useMessages()
const words = computed(() => t.value.interactions.handover)
const rights = computed(() => props.preview.rights.map((right) => words.value.right[right]).join(', '))
const released = computed(
  () => props.preview.released.map((grant) => words.value.grant[grant]).join(', ') || words.value.none
)
const outstanding = computed(
  () =>
    props.preview.outstanding.map((event) => words.value.outstandingItem(event.sequence)).join(', ') || words.value.none
)
</script>

<template>
  <dl class="handover-preview" data-test="handover-preview">
    <dt>{{ words.target }}</dt>
    <dd>{{ words.recipientName(preview.recipient.name, preview.recipient.agent) }}</dd>
    <dt>{{ words.versionHeading }}</dt>
    <dd>{{ words.version(preview.version) }}</dd>
    <dt>{{ words.rights }}</dt>
    <dd>{{ rights }}</dd>
    <dt>{{ words.released }}</dt>
    <dd>{{ released }}</dd>
    <dt>{{ words.outstanding }}</dt>
    <dd>{{ outstanding }}</dd>
  </dl>
</template>

<style scoped>
.handover-preview {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
  margin: 0;
}

.handover-preview dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
