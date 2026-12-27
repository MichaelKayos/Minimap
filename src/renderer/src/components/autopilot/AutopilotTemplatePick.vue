<script setup lang="ts">
/**
 * Die Auswahl der Vorlage eines Einstiegs im Abschnitt Autopilot der Seite Einstellungen (always-on-agents/08, Q26;
 * app-rahmen/89): eine Zeile, die Vorlagen nach Herkunft gruppiert. Lehnt der Abschnitt die geltende ab (Q76), steht
 * der Grund als Wort in der Zeile, die Auswahl gilt als ungültig und nichts wird geschrieben.
 */
import { computed } from 'vue'
import type { AutopilotEntry } from '../../../../shared/autopilot/unattended-start'
import type { SessionTemplate, TemplateOrigin } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import SettingsRow from '../settings/SettingsRow.vue'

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
  <SettingsRow :label="caption" :setting="`autopilot-${entry}`">
    <span v-if="refusal" :id="refusalId" class="state error template-refused">{{ refusal }}</span>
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
  </SettingsRow>
</template>
