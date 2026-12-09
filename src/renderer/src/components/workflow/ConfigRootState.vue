<script setup lang="ts">
/** Unter dem Basisordner in „Workflow konfigurieren“: was die Prüfung ergab, oder der Hinweis, solange sie läuft. */
import type { RootProblem } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'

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
    <template v-if="problem">
      {{ t.workflow.features.rootProblem(root, problem) }}
      <template v-if="problem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
    </template>
    <template v-else-if="checked"><AppIcon name="check" /> {{ t.workflow.config.rootOk }}</template>
    <template v-else>{{ t.workflow.config.rootHint }}</template>
  </small>
</template>

<style scoped>
.workflow-config small.root-state .ui-icon {
  width: 14px;
  height: 14px;
}
</style>
