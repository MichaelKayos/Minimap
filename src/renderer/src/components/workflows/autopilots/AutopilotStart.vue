<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { missingInputs, startFields } from '../../../../../shared/workflows/autopilots/form'
import { asObject } from '../../../../../shared/util/as-object'
import type { Trigger } from '../../../../../shared/workflows/triggers'
import { useMessages } from '../../../composables/use-i18n'
import { useProjectChoices } from '../../../composables/use-project-choices'
import { triggerLine } from '../../../workflows/autopilots/lines'
import { texts } from '../../../workflows/autopilots/texts'
import EventChoice from '../events/EventChoice.vue'
import TriggerInputs from '../triggers/TriggerInputs.vue'

// „Startet bei“: ein Ereignis mit Filter und Eingaben. Andere Auslöser ändert der Editor des Workflows.
const props = defineProps<{ trigger: Trigger; settings: unknown }>()
defineEmits<{ patch: [change: Record<string, unknown>]; assign: [change: Record<string, unknown>] }>()
const t = useMessages()
const l = computed(texts)
const event = computed(() => (props.trigger.kind === 'event' ? props.trigger : undefined))
const project = useProjectChoices(() => event.value?.event ?? '')
const assignable = computed(
  () => !!event.value?.inputs || startFields({ settings: asObject(props.settings) }).length > 0
)
/** Offen steht die Zuordnung nur, wenn ein Pflichtfeld leer blieb; ein Klick darin klappt sie nicht zu. */
const assigning = ref(false)
watch(
  [() => event.value?.event, () => props.settings],
  () => (assigning.value = missingInputs(props.trigger, props.settings).length > 0),
  { immediate: true }
)
</script>
<template>
  <template v-if="event">
    <EventChoice
      :caption="l.startsWith"
      :event="event.event"
      :where="event.where ?? {}"
      :project="project"
      @choose="$emit('patch', { event: $event, where: undefined })"
      @filter="$emit('patch', { where: $event })"
    />
    <details v-if="assignable" :open="assigning" @toggle="assigning = ($event.target as HTMLDetailsElement).open">
      <summary>{{ l.inputs }}</summary>
      <TriggerInputs :raw="event" :settings="settings" @patch="$emit('assign', $event)" />
    </details>
  </template>
  <div v-else class="field">
    <span class="caption">{{ l.startsWith }}</span>
    <span>{{ triggerLine(trigger, project, t.workflows.monitor.triggers) }}</span>
  </div>
</template>
