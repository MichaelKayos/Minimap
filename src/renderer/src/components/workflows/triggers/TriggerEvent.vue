<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useProjectChoices } from '../../../composables/use-project-choices'
import { asObject } from '../../../../../shared/util/as-object'
import EventChoice from '../events/EventChoice.vue'

// Ein Ereignis des Katalogs mit einem Filter je Feld der Nutzlast (architecture/129, workflows/75).
const props = defineProps<{ raw: Record<string, unknown> }>()
defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const name = computed(() => String(props.raw['event'] ?? ''))
const where = computed(() => asObject(props.raw['where']))
const project = useProjectChoices(() => name.value)
</script>
<template>
  <EventChoice
    :caption="t.workflows.monitor.triggers.event"
    :event="name"
    :where="where"
    :project="project"
    @choose="$emit('patch', { event: $event, where: undefined })"
    @filter="$emit('patch', { where: $event })"
  />
</template>
