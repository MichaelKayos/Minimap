<script setup lang="ts">
/**
 * Abschnitt „Workflow › Vorlagen“ (app-rahmen/83, Entscheidung 11): der Reiter „Vorlagen“ des Dialogs auf der Seite.
 * Seit app-rahmen/90 speichert `ConfigTemplatesTab` selbst still nach der Frist (`use-template-autosave.ts`).
 */
import { onMounted, useTemplateRef } from 'vue'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'
import { withoutTooltips } from './tooltips'

const box = useTemplateRef<HTMLElement>('box')
onMounted(() => withoutTooltips(box.value))
</script>

<template>
  <div ref="box" class="config-sections workflow-config settings-templates" data-setting="templates">
    <ConfigTemplatesTab />
  </div>
</template>
