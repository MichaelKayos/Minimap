<script setup lang="ts">
/**
 * Reiter „Variablen“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/37, Q13): der lesende Katalog aller
 * Vorlagenvariablen aus dem Verzeichnis, je Kontext eine Gruppe, je Variable Namen (de, en, Aliase), Beschreibung,
 * wo verfügbar und Beispielwert aus der aktuellen Umgebung, „leer“, wo der Kontext fehlt. Jeder Eintrag trägt den
 * Anker `variable-<id>` als `id` und `data-setting`: „Aufruf“ verweist je Weg dorthin (Q23). Filter nach Text und
 * Ort. Den Kontext gibt beim Bau (38) der Vertrag, hier der Rahmen.
 */
import { computed, useId } from 'vue'
import type { TemplateContext, TemplateUseId } from '@src/shared/template-variables/types'
import { templateVariables } from '@src/shared/template-variables/registry'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { useCliCallMessages } from '@src/renderer/src/composables/use-cli-call-messages'
import { useVariableWords } from './texte'
import { braced, catalogGroups, usesInRegistry } from './variable-view'

const props = defineProps<{
  context: TemplateContext
  /** Woher die Beispielwerte kommen: Titel des gewählten Tickets, fehlt ohne. */
  ticket?: string | undefined
  repository: boolean
}>()
const query = defineModel<string>('query', { default: '' })
const use = defineModel<TemplateUseId | ''>('use', { default: '' })

const t = useCliCallMessages()
const words = useVariableWords()
const id = useId()

const describe = (variable: (typeof templateVariables)[number]) => t.value.templateVariables[variable.description]
const groups = computed(() =>
  catalogGroups(props.context, currentLanguage(), { query: query.value, use: use.value }, describe)
)
const shown = computed(() => groups.value.reduce((sum, group) => sum + group.rows.length, 0))
const uses = usesInRegistry()

/** Ein Ort als Wort: die fünf Sitzungsvorlagen und der Worktree heißen wie ihr Einstieg. */
function useName(use: TemplateUseId): string {
  const entries = t.value.workflow.templates.manage.entryNames
  const own = words.value.uses
  switch (use) {
    case 'ticket-session':
      return entries.ticket
    case 'feature-session':
      return entries['new-feature']
    case 'board-session':
      return entries['feature-session']
    case 'epic-session':
      return entries['epic-session']
    case 'free-session':
      return entries.session
    case 'worktree':
      return entries.worktree
    default:
      return own[use]
  }
}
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
        <option v-for="entry in uses" :key="entry" :value="entry">{{ useName(entry) }}</option>
      </select>
      <span class="catalog-count" role="status">{{ words.count(shown, templateVariables.length) }}</span>
      <span class="catalog-source">
        <span>{{ ticket ? words.ticket(ticket) : words.noTicket }}</span>
        <span v-if="!repository">{{ words.noRepository }}</span>
      </span>
    </div>

    <p v-if="!groups.length" class="catalog-none">{{ words.noHits }}</p>

    <section v-for="group in groups" :key="group.context" class="catalog-group" :aria-labelledby="`${id}-${group.context}`">
      <h2 :id="`${id}-${group.context}`">{{ words.contexts[group.context] }}</h2>
      <div class="catalog-head" aria-hidden="true">
        <span>{{ words.columns.variable }}</span>
        <span>{{ words.columns.uses }}</span>
        <span>{{ words.columns.example }}</span>
      </div>
      <dl class="catalog-rows">
        <div
          v-for="row in group.rows"
          :id="row.anchor"
          :key="row.id"
          class="catalog-row"
          :data-setting="row.anchor"
          tabindex="-1"
        >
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
            <span v-for="(entry, index) in row.uses" :key="entry.use" class="use"
              >{{ useName(entry.use) }}<span v-if="entry.required" class="required"> ({{ words.required }})</span
              ><span v-if="index < row.uses.length - 1">, </span></span
            >
          </dd>
          <dd class="catalog-value">
            <span class="visually-hidden">{{ words.columns.example }}</span>
            <span v-if="row.value.kind === 'empty'" class="empty">{{ words.empty }}</span>
            <template v-else>
              <code v-for="(line, index) in row.value.lines" :key="index">{{ line }}</code>
              <span v-if="row.value.more" class="more">{{ words.more(row.value.more) }}</span>
            </template>
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.variable-catalog {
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

.catalog-head,
.catalog-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 190px) minmax(0, 250px);
  gap: 4px 16px;
}

.catalog-head {
  padding: 4px 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  border-bottom: 1px solid var(--line);
}

.catalog-rows {
  margin: 0;
}

.catalog-row {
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

.alias {
  font-size: var(--text-s);
}

.description {
  color: var(--muted);
  font-size: var(--text-s);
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
  gap: 0;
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
  .catalog-head {
    display: none;
  }

  .catalog-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .catalog-source {
    margin-left: 0;
  }
}
</style>
