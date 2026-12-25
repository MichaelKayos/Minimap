<script setup lang="ts">
import { computed } from 'vue'
import { triggerOf } from '../../../../../shared/workflows/triggers'
import { useMessages } from '../../../composables/use-i18n'
import type { ProjectChoices } from '../../../workflows/event-names'
import { triggerLine } from '../../../workflows/autopilots/lines'
import type { AutopilotTemplate } from '../../../../../shared/workflows/autopilot-template'
import { texts } from '../../../workflows/autopilots/texts'

const props = defineProps<{ templates: readonly AutopilotTemplate[]; project: ProjectChoices }>()
defineEmits<{ choose: [template: AutopilotTemplate] }>()
const t = useMessages()
const l = computed(texts)
const cards = computed(() =>
  props.templates.map((template) => {
    const trigger = triggerOf(template.definition)
    const line = trigger && triggerLine(trigger, props.project, t.value.workflows.monitor.triggers)
    return { template, line }
  })
)
</script>
<template>
  <section aria-labelledby="autopilot-templates">
    <h2 id="autopilot-templates">{{ l.templates }}</h2>
    <ul>
      <li v-for="{ template, line } in cards" :key="template.id">
        <strong>{{ template.name }}</strong>
        <span>{{ line }}</span>
        <button
          type="button"
          class="button"
          :data-template="template.id"
          :aria-label="l.setUpNamed(template.name)"
          @click="$emit('choose', template)"
        >
          {{ l.setUp }}
        </button>
      </li>
    </ul>
  </section>
</template>
<style scoped>
h2 {
  margin: 0 0 10px;
  font-size: var(--text-l);
}
ul {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 252px), 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  grid-template-rows: auto 1fr auto;
  min-width: 0;
  overflow-wrap: anywhere;
  display: grid;
  gap: 6px;
  justify-items: start;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}
span {
  color: var(--muted);
}
.button {
  margin-top: 6px;
}
</style>
