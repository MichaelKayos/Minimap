<script setup lang="ts">
/**
 * Reiter „Variablen“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/38, Clickdummy 37, Q13): der lesende Katalog
 * aller Vorlagenvariablen aus dem Verzeichnis, je Kontext eine Gruppe, je Variable Namen (Sprache der App zuerst, dann
 * die andere, Aliase), Beschreibung, wo verfügbar und Beispielwert aus der aktuellen Umgebung, „leer“, wo der Kontext
 * fehlt. Jeder Eintrag trägt den Anker `variable-<id>` als `id` und `data-setting`: Die Seite springt dorthin wie zu
 * einem Treffer der Suche (`page.open('workflow-templates', 'variable-<id>')`, Q23, Q40). Filter nach Text und Ort.
 */
import { computed, useId } from 'vue'
import type { TemplateContext, TemplateUseId, TemplateVariable } from '../../../../shared/template-variables/types'
import { templateVariables } from '../../../../shared/template-variables/registry'
import { currentLanguage } from '../../composables/use-i18n'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { catalogGroups, useLabel, usesInRegistry } from '../../workflow/template-variables-view'
import TemplateVariableRow from './TemplateVariableRow.vue'

const props = withDefaults(
  defineProps<{
    context: TemplateContext
    /** Woher die Beispielwerte kommen: Titel des gewählten Tickets, fehlt ohne. */
    ticket?: string | undefined
    repository: boolean
    /** Das Verzeichnis; eine neue Variable erscheint ohne Änderung hier. */
    variables?: readonly TemplateVariable[]
  }>(),
  { ticket: undefined, variables: () => templateVariables }
)
const query = defineModel<string>('query', { default: '' })
const use = defineModel<TemplateUseId | ''>('use', { default: '' })

const t = useCliCallMessages()
const words = computed(() => t.value.workflow.templates.variables)
const id = useId()

const describe = (variable: TemplateVariable) => t.value.templateVariables[variable.description]
const groups = computed(() =>
  catalogGroups(props.context, currentLanguage(), { query: query.value, use: use.value }, describe, props.variables)
)
const shown = computed(() => groups.value.reduce((sum, group) => sum + group.rows.length, 0))

/** Die Auswahl „Verfügbar in“: die Orte des Verzeichnisses als Wort. */
const useOptions = computed(() =>
  usesInRegistry(props.variables).map((use) => ({
    use,
    label: useLabel(use, t.value.workflow.templates.manage.entryNames, words.value.uses)
  }))
)
const source = computed(() => (props.ticket ? words.value.ticket(props.ticket) : words.value.noTicket))
</script>

<template>
  <div class="variable-catalog">
    <div class="catalog-bar">
      <input
        v-model="query"
        class="catalog-filter"
        type="search"
        :placeholder="words.filter"
        :aria-label="words.filter"
        spellcheck="false"
        autocomplete="off"
      />
      <select v-model="use" class="catalog-use" :aria-label="words.usesFilter">
        <option value="">{{ words.allUses }}</option>
        <option v-for="option in useOptions" :key="option.use" :value="option.use">{{ option.label }}</option>
      </select>
      <span class="catalog-count" role="status">{{ words.count(shown, variables.length) }}</span>
      <span class="catalog-source">
        <span>{{ source }}</span>
        <span v-if="!repository">{{ words.noRepository }}</span>
      </span>
    </div>

    <p v-if="!groups.length" class="catalog-none">{{ words.noHits }}</p>

    <section
      v-for="group in groups"
      :key="group.context"
      class="catalog-group"
      :aria-labelledby="`${id}-${group.context}`"
    >
      <h2 :id="`${id}-${group.context}`">{{ words.contexts[group.context] }}</h2>
      <div class="catalog-head" aria-hidden="true">
        <span>{{ words.columns.variable }}</span>
        <span>{{ words.columns.uses }}</span>
        <span>{{ words.columns.example }}</span>
      </div>
      <dl class="catalog-rows">
        <TemplateVariableRow v-for="row in group.rows" :key="row.id" :row="row" />
      </dl>
    </section>
  </div>
</template>

<style scoped>
.variable-catalog {
  --catalog-columns: minmax(0, 1fr) minmax(0, 190px) minmax(0, 250px);

  display: grid;
  gap: 4px;
}

.catalog-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 4px 0 8px;
}

.catalog-filter {
  flex: 0 1 240px;
  min-width: 140px;
}

.catalog-use {
  flex: 0 1 220px;
  min-width: 0;
}

.catalog-count,
.catalog-source {
  color: var(--muted);
  font-size: var(--text-s);
}

.catalog-source {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  min-width: 0;
  margin-left: auto;
}

.catalog-source span {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.catalog-none {
  margin: 12px 0;
  color: var(--muted);
}

.catalog-group h2 {
  margin: 18px 0 4px;
  font-size: var(--text-m);
  font-weight: 700;
}

.catalog-head {
  display: grid;
  grid-template-columns: var(--catalog-columns);
  gap: 4px 16px;
  padding: 4px 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  border-bottom: 1px solid var(--line);
}

.catalog-rows {
  margin: 0;
}

@container settings (max-width: 640px) {
  .catalog-head {
    display: none;
  }

  .catalog-source {
    margin-left: 0;
  }
}
</style>
