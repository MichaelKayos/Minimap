<script setup lang="ts">
/**
 * Abschnitt „Workflow › Vorlagen“ mit drei Reitern (cli-aufrufe/37, Q13): „Vorlagen“ (die Sitzungsvorlagen wie
 * heute, `ConfigTemplatesTab.vue`), „Prompt-Texte“ (Ticket 24/25, hier leer) und „Variablen“ (der Katalog). Löst
 * `reveal(id)` den Sprung zu einer Variable aus (aus „Aufruf“, Q23, oder unter dem Prompt einer Vorlage), wechselt
 * der Abschnitt auf „Variablen“ und markiert den Eintrag wie ein Treffer der Suche (`data-flash`). Ersetzt beim Bau
 * (38) den Inhalt von `SettingsTemplates.vue`.
 */
import { nextTick } from 'vue'
import type { TemplateContext, TemplateUseId } from '@src/shared/template-variables/types'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'
import { useVariableWords } from './texte'
import { anchorOf, type TemplatesTab } from './variable-view'
import TemplateVariableCatalog from './TemplateVariableCatalog.vue'

defineProps<{ context: TemplateContext; ticket?: string | undefined; repository: boolean }>()
const tab = defineModel<TemplatesTab>('tab', { required: true })
const query = defineModel<string>('query', { default: '' })
const use = defineModel<TemplateUseId | ''>('use', { default: '' })
const words = useVariableWords()
const tabs: TemplatesTab[] = ['templates', 'prompts', 'variables']

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const at = tabs.indexOf(tab.value)
  const next = tabs[(at + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]!
  tab.value = next
  ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
}

/** Zum Eintrag einer Variable; `keep`: die Markierung bleibt (Bild des Clickdummys), sonst nach 1,6 s weg. */
async function reveal(id: string, keep = false): Promise<void> {
  query.value = ''
  use.value = ''
  tab.value = 'variables'
  await nextTick()
  const row = document.querySelector<HTMLElement>(`[data-setting="${anchorOf(id)}"]`)
  if (!row) return
  row.scrollIntoView({ block: 'center' })
  row.setAttribute('data-flash', '')
  row.focus({ preventScroll: true })
  if (!keep) setTimeout(() => row.removeAttribute('data-flash'), 1600)
}

defineExpose({ reveal })
</script>

<template>
  <div class="settings-templates" data-setting="templates">
    <div class="templates-tabs segmented" role="tablist" :aria-label="words.tabsLabel" @keydown="keydown">
      <button
        v-for="key in tabs"
        :id="`templates-tab-${key}`"
        :key="key"
        type="button"
        role="tab"
        :data-tab="key"
        :aria-selected="tab === key"
        :aria-controls="`templates-panel-${key}`"
        :tabindex="tab === key ? 0 : -1"
        @click="tab = key"
      >
        {{ words.tabs[key] }}
      </button>
    </div>
    <div :id="`templates-panel-${tab}`" class="templates-panel" role="tabpanel" :aria-labelledby="`templates-tab-${tab}`">
      <ConfigTemplatesTab v-if="tab === 'templates'" />
      <TemplateVariableCatalog
        v-else-if="tab === 'variables'"
        v-model:query="query"
        v-model:use="use"
        :context="context"
        :ticket="ticket"
        :repository="repository"
      />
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
