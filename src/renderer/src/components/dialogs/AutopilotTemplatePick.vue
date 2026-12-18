<script setup lang="ts">
/**
 * Die Auswahl der Vorlage eines Einstiegs im Reiter „Einstellungen“ des
 * Dialogs „Autopilot“ (always-on-agents/08, Q26): die Vorlagen nach Herkunft
 * gruppiert. Lehnt „Übernehmen“ die geltende ab (Q76), steht das Wort darunter
 * und die Auswahl gilt als ungültig.
 */
import { computed } from 'vue'
import type { AutopilotEntry } from '../../../../shared/autopilot/unattended-start'
import type { SessionTemplate, TemplateOrigin } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  entry: AutopilotEntry
  caption: string
  value: string
  groups: readonly { origin: TemplateOrigin; list: readonly SessionTemplate[] }[]
  refusal?: string | undefined
}>()
const emit = defineEmits<{ change: [id: string] }>()
const t = useMessages()

const refusalId = computed(() => `autopilot-refused-${props.entry}`)
</script>

<template>
  <label class="field">
    <span class="caption">{{ caption }}</span>
    <select
      :class="`template-${entry}`"
      :value="value"
      :aria-invalid="refusal ? 'true' : undefined"
      :aria-describedby="refusal ? refusalId : undefined"
      @change="emit('change', ($event.target as HTMLSelectElement).value)"
    >
      <optgroup v-for="group in groups" :key="group.origin" :label="t.workflow.templates.picker.origin[group.origin]">
        <option v-for="template in group.list" :key="template.id" :value="template.id">{{ template.name }}</option>
      </optgroup>
    </select>
    <small v-if="refusal" :id="refusalId" class="error template-refused">{{ refusal }}</small>
  </label>
</template>

<style scoped>
/* Wie die übrigen Auswahlen im Reiter (AutopilotSettings.vue). */
select {
  width: 100%;
}
</style>
