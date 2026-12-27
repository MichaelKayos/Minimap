<script setup lang="ts">
/**
 * Welche Komponente einen Abschnitt der Seite Einstellungen zeigt (app-rahmen/84): je Abschnitt des Registers
 * (`settings/settings-sections.ts`) genau eine Zeile, außer der Gruppe, die eine Kern-Erweiterung mitbringt
 * (Behälter `settingsGroups`). Jede Komponente lädt erst, wenn ihr Abschnitt zu sehen ist.
 */
import { computed, defineAsyncComponent, type Component } from 'vue'
import type { SectionId } from '../../settings/settings-sections'
import { usePluginSlotsStore } from '../../stores/plugin-slots'

const lazy = defineAsyncComponent

const SECTIONS: Partial<Record<SectionId, Component>> = {
  // Allgemein (app-rahmen/85)
  general: lazy(() => import('./SettingsGeneralSection.vue')),

  // Dokumente (app-rahmen/85)
  documents: lazy(() => import('./SettingsDocumentsSection.vue')),

  // Ordner: ENVIRONMENT.md (ADR 0038)
  'environment-file': lazy(() => import('../environment-file/SettingsEnvironmentFile.vue')),

  // Anbieter › Vorgaben (app-rahmen/86)
  providers: lazy(() => import('./SettingsProviderDefaults.vue')),

  // Anbieter › Konten (mehrere-konten/06)
  accounts: lazy(() => import('./SettingsAccounts.vue')),

  // Anbieter › Verbindungen und Diagnose (app-rahmen/86)
  connections: lazy(() => import('./SettingsProviderChecks.vue')),

  // Anbieter › Aufruf (cli-aufrufe/10)
  calls: lazy(() => import('./ProviderCallSection.vue')),

  // Anbieter › Ollama (ollama-integration/09, G23)
  ollama: lazy(() => import('./ProviderOllama.vue')),

  // Autopilot (app-rahmen/89)
  autopilot: lazy(() => import('./SettingsAutopilot.vue')),

  // Workflow › Board (app-rahmen/90)
  workflow: lazy(() => import('./SettingsWorkflow.vue')),

  // Workflow › Vorlagen (app-rahmen/90)
  'workflow-templates': lazy(() => import('./SettingsTemplates.vue')),

  // Erweiterungen
  extensions: lazy(() => import('./SettingsExtensionsGroup.vue')),

  // MCP-Server (mcp-server/07 bis 09)
  'mcp-server': lazy(() => import('./SettingsMcpServerGroup.vue'))
}

const props = defineProps<{ section: SectionId }>()
const slots = usePluginSlotsStore()
/** Die Gruppe einer Kern-Erweiterung (Entscheidungen, agent-driven-interactions/10) bringt sie selbst mit. */
const shown = computed(() => SECTIONS[props.section] ?? slots.settingsGroups[props.section])
</script>

<template>
  <component v-if="shown" :is="shown" />
  <component
    v-else-if="section.startsWith('inbox-') && slots.panes.inboxSettings"
    :is="slots.panes.inboxSettings"
    :section="section"
  />
</template>
