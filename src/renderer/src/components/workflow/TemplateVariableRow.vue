<script setup lang="ts">
/**
 * Eine Zeile im Katalog der Vorlagenvariablen (cli-aufrufe/38): Namen (Sprache der App zuerst, Aliase), Beschreibung,
 * wo verfügbar (mit „Pflicht“) und Beispielwert, „leer“ ohne Wert. Trägt den Anker `variable-<id>` als `id` und
 * `data-setting`, Ziel des Sprungs der Seite Einstellungen.
 */
import { computed } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { braced, useLabel, type CatalogRow } from '../../workflow/template-variables-view'

const props = defineProps<{ row: CatalogRow }>()
const t = useCliCallMessages()
const words = computed(() => t.value.workflow.templates.variables)
const uses = computed(() =>
  props.row.uses.map(({ use, required }, index) => ({
    use,
    label: useLabel(use, t.value.workflow.templates.manage.entryNames, words.value.uses),
    required: !!required,
    separator: index < props.row.uses.length - 1
  }))
)
const value = computed(() =>
  props.row.value.kind === 'value' ? props.row.value : { lines: [] as string[], more: 0, empty: true }
)
</script>

<template>
  <div :id="row.anchor" class="catalog-row" :data-setting="row.anchor" tabindex="-1">
    <dt class="catalog-name">
      <span class="names">
        <code v-for="name in row.names" :key="name">{{ braced(name) }}</code>
        <span v-for="alias in row.aliases" :key="alias" class="alias">
          {{ words.alias }} <code>{{ braced(alias) }}</code>
        </span>
      </span>
      <span class="description">{{ t.templateVariables[row.description] }}</span>
    </dt>
    <dd class="catalog-uses">
      <span class="visually-hidden">{{ words.columns.uses }}</span>
      <span v-for="entry in uses" :key="entry.use" class="use"
        >{{ entry.label }}<span v-if="entry.required" class="required"> ({{ words.required }})</span
        ><span v-if="entry.separator">, </span></span
      >
    </dd>
    <dd class="catalog-value">
      <span class="visually-hidden">{{ words.columns.example }}</span>
      <span v-if="'empty' in value" class="empty">{{ words.empty }}</span>
      <code v-for="(line, index) in value.lines" :key="index">{{ line }}</code>
      <span v-if="value.more" class="more">{{ words.more(value.more) }}</span>
    </dd>
  </div>
</template>

<style scoped>
.catalog-row {
  display: grid;
  grid-template-columns: var(--catalog-columns);
  gap: 4px 16px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  scroll-margin: 48px;
}

.catalog-row:focus {
  outline: none;
}

.catalog-row:focus-visible {
  outline: 2px solid var(--line-accent);
  outline-offset: -2px;
}

.catalog-name {
  display: grid;
  align-content: start;
  gap: 2px;
  min-width: 0;
}

.names {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
}

.names code,
.catalog-value code {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.names code:first-child {
  color: var(--text);
  font-weight: 600;
}

.names code + code,
.alias {
  color: var(--muted);
}

.alias,
.description {
  font-size: var(--text-s);
}

.description {
  color: var(--muted);
}

.catalog-uses {
  margin: 0;
  font-size: var(--text-s);
}

.use {
  white-space: nowrap;
}

.use:not(:last-child)::after {
  content: ' ';
  white-space: normal;
}

.required {
  color: var(--muted);
}

.catalog-value {
  display: grid;
  align-content: start;
  min-width: 0;
  margin: 0;
}

.catalog-value code {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty,
.more {
  color: var(--hidden);
  font-size: var(--text-s);
}

@container settings (max-width: 640px) {
  .catalog-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
