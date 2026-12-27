<script setup lang="ts">
/**
 * Unter dem Pfad im Ordner (Abschnitt „Workflow › Board“ der Einstellungen, app-rahmen/90): was die Prüfung ergab,
 * als Wort. Solange sie läuft, steht nichts da (Entscheidung 8: kein Hinweissatz).
 */
import type { RootProblem } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{
  root: string
  problem: RootProblem | undefined
  checked: boolean
  /** Ein Problem, das das Speichern aufhält (ein fehlender Ordner hält es nicht auf). */
  error: boolean
}>()

const t = useMessages()
</script>

<template>
  <small
    id="workflow-root-state"
    class="root-state"
    :class="{ error, missing: problem === 'missing', ok: checked && !problem }"
    role="status"
  >
    <template v-if="problem">{{ t.workflow.features.rootProblem(root, problem) }}</template>
    <template v-else-if="checked"><AppIcon name="check" class="small" /> {{ t.workflow.config.rootOk }}</template>
  </small>
</template>
