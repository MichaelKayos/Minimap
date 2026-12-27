<script setup lang="ts">
/**
 * Abschnitt „Autopilot“ (app-rahmen/83, Entscheidungen 4 und 5): der echte Reiter „Einstellungen“ des Dialogs
 * (`AutopilotSettings.vue`) auf der Seite, ohne „Übernehmen“. Eine Änderung gilt kurz danach, solange keine Vorlage
 * abgelehnt ist (Q76); sonst nennt der Reiter selbst den Grund, und nichts wird geschrieben.
 */
import { computed, onMounted, shallowRef } from 'vue'
import { draftOf, draftTemplateRefusals, type AutopilotDraft } from '@src/renderer/src/autopilot/autopilot-settings'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import AutopilotSettings from '@src/renderer/src/components/autopilot/AutopilotSettings.vue'
import '@src/renderer/src/components/dialogs/autopilot-dialog.css'
import { useSaveSoon } from './speichern'

const autopilot = useAutopilotStore()
const board = useWorkflowStateStore()
const templates = useWorkflowTemplatesStore()
const draft = shallowRef<AutopilotDraft>()

onMounted(async () => {
  const saved = await autopilot.loadConfig()
  draft.value = draftOf(saved ?? DEFAULT_AUTOPILOT)
})

const refusals = computed(() =>
  draft.value && board.config
    ? draftTemplateRefusals(draft.value, board.config, (entry) => ({
        offered: templates.templatesOf(entry),
        standard: templates.defaultTemplate(entry)
      }))
    : {}
)

const saver = useSaveSoon(() => {
  if (draft.value && !Object.keys(refusals.value).length) void autopilot.apply(draft.value)
})
function change(next: AutopilotDraft): void {
  draft.value = next
  saver.soon()
}
</script>

<template>
  <div class="autopilot-dialog settings-autopilot" data-setting="autopilot">
    <AutopilotSettings v-if="draft" :draft="draft" :refusals="refusals" @change="change" />
  </div>
</template>
