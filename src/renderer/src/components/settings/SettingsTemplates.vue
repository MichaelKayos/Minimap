<script setup lang="ts">
/**
 * Abschnitt „Workflow › Vorlagen“ der Seite Einstellungen (app-rahmen/90; Reiter cli-aufrufe/38, Q13, Q38, Q40):
 * „Vorlagen“ mit Liste und Entwurf der Vorlagen (`ConfigTemplatesTab.vue`, eine geänderte Vorlage schreibt sich still in
 * ihre Datei), „Prompt-Texte“ (cli-aufrufe/25, `PromptTextsTab.vue`, geladen beim ersten Wählen) und
 * „Variablen“, der lesende Katalog der Vorlagenvariablen. Die Reiter bleiben mit `KeepAlive` stehen, damit Auswahl und
 * Entwurf beim Wechsel bleiben. Reiter und Filter stehen im Store der Seite: Ein Ziel `variable-<id>` wechselt dort auf
 * „Variablen“, bevor der Abschnitt lädt; ein Verweis unter dem Prompt geht denselben Weg.
 */
import { defineAsyncComponent } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useTemplateExample } from '../../composables/use-template-example'
import { useSettingsPageStore } from '../../stores/settings-page'
import { anchorOf, TEMPLATES_TABS } from '../../workflow/templates-tabs'
import ConfigTemplatesTab from '../workflow/ConfigTemplatesTab.vue'
import TemplateVariableCatalog from '../workflow/TemplateVariableCatalog.vue'

const t = useMessages()
const page = useSettingsPageStore()
const example = useTemplateExample()
const PromptTextsTab = defineAsyncComponent(() => import('../workflow/PromptTextsTab.vue'))

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const list = TEMPLATES_TABS
  const at = list.indexOf(page.templatesTab)
  const next = list[(at + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length]!
  page.templatesTab = next
  ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
}

/** Ein Verweis unter dem Prompt: zum Eintrag im Katalog, wie ein Treffer der Suche. */
const reveal = (id: string): void => page.open('workflow-templates', anchorOf(id))
</script>

<template>
  <div class="settings-templates" data-setting="templates">
    <div
      class="templates-tabs segmented"
      role="tablist"
      :aria-label="t.workflow.templates.tabsLabel"
      @keydown="keydown"
    >
      <button
        v-for="key in TEMPLATES_TABS"
        :id="`templates-tab-${key}`"
        :key="key"
        type="button"
        role="tab"
        :data-tab="key"
        :aria-selected="page.templatesTab === key"
        :aria-controls="`templates-panel-${key}`"
        :tabindex="page.templatesTab === key ? 0 : -1"
        @click="page.templatesTab = key"
      >
        {{ t.workflow.templates.tabs[key] }}
      </button>
    </div>
    <div
      :id="`templates-panel-${page.templatesTab}`"
      class="templates-panel"
      role="tabpanel"
      :aria-labelledby="`templates-tab-${page.templatesTab}`"
    >
      <KeepAlive>
        <ConfigTemplatesTab v-if="page.templatesTab === 'templates'" @reveal="reveal" />
        <PromptTextsTab v-else-if="page.templatesTab === 'prompts'" />
        <TemplateVariableCatalog
          v-else
          v-model:query="page.variableFilter.query"
          v-model:use="page.variableFilter.use"
          :context="example.context.value"
          :ticket="example.ticket.value"
          :repository="example.repository.value"
        />
      </KeepAlive>
    </div>
  </div>
</template>

<style scoped>
.templates-tabs {
  width: fit-content;
  margin-bottom: 14px;
}

.templates-tabs > button {
  padding: 0 14px;
}

.templates-panel {
  min-width: 0;
}
</style>
