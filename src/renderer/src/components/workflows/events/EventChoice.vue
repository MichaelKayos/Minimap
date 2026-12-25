<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue'
import { describeEvent, type ProjectChoices, type Where } from '../../../workflows/event-names'
import AppIcon from '../../ui/AppIcon.vue'
import EventFilters from './EventFilters.vue'
import EventPicker from './EventPicker.vue'

/**
 * Ein Ereignis mit seinem Filter wählen (workflows/75): die Wahl als Zeile, aufgeklappt die Liste, sonst die Felder. Ohne
 * Store: Was das Projekt an Werten kennt, kommt als `project` (`useProjectChoices`).
 */
const props = defineProps<{ caption: string; event: string; where: Where; project: ProjectChoices }>()
const emit = defineEmits<{ choose: [event: string]; filter: [where: Where | undefined] }>()
const id = useId()
const opener = useTemplateRef('opener')
const picking = ref(false)
const line = computed(() => describeEvent(props.event, props.where, props.project))
function close() {
  picking.value = false
  opener.value?.focus()
}
function choose(event: string) {
  if (event !== props.event) emit('choose', event)
  close()
}
</script>
<template>
  <div class="field">
    <span :id="`${id}-caption`" class="caption">{{ caption }}</span>
    <button
      :id="`${id}-line`"
      ref="opener"
      type="button"
      class="chosen"
      data-trigger="event"
      :aria-expanded="picking"
      :aria-labelledby="`${id}-caption ${id}-line`"
      @click="picking = !picking"
    >
      <span>{{ line }}</span>
      <AppIcon name="right" />
    </button>
    <EventPicker v-if="picking" :selected="event" @choose="choose" @close="close" />
  </div>
  <EventFilters v-if="!picking" :event="event" :where="where" :project="project" @filter="$emit('filter', $event)" />
</template>
<style scoped>
.chosen {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
  cursor: pointer;
}
.chosen :deep(svg) {
  flex: none;
}
.chosen[aria-expanded='true'] :deep(svg) {
  transform: rotate(90deg);
}
</style>
