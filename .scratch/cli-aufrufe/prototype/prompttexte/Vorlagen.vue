<script setup lang="ts">
/**
 * Der Rahmen des Clickdummys cli-aufrufe/24: Einstellungen › Workflow › Vorlagen in der Spalte von 860 px
 * (`settings-page.css`, `data-section="workflow-templates"`) mit den Reitern „Vorlagen“ (die echte
 * `ConfigTemplatesTab.vue`), „Prompt-Texte“ (die echte `PromptTextsTab.vue` aus Ticket 25) und „Variablen“ (Ticket 37, hier leer).
 * Nur der Rahmen kennt den Clickdummy: Ein Zustand setzt den falschen Hauptprozess, wählt Text und Sprache und tippt,
 * wo ein Grund erst beim Speichern entsteht, wie ein Nutzer.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { Language } from '@src/shared/i18n'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { usePromptTextsStore } from '@src/renderer/src/stores/prompt-texts'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'
import PromptTextsTab from '@src/renderer/src/components/workflow/PromptTextsTab.vue'
import '@src/renderer/src/components/settings/settings-page.css'
import { useClickdummy } from '@clickdummy/kit'
import { useFake } from './daten'
import { usePromptWords } from './texte'
import { LOAD, SCENARIOS } from './zustaende'

type Tab = 'templates' | 'prompts' | 'variables'
const TABS: readonly Tab[] = ['templates', 'prompts', 'variables']

const { state, load, isOn } = useClickdummy()
const fake = useFake()
const t = useMessages()
const words = usePromptWords()
const environment = useEnvironmentStore()
const promptTexts = usePromptTextsStore()

const tab = ref<Tab>('prompts')
const selected = ref<PromptTextId>('turn.decision')
const language = ref<Language>()
const filter = ref('')
/** Jeder Zustand hängt den Reiter neu ein: keine Entwürfe oder Gründe aus dem vorigen. */
const round = ref(0)

const scope = computed(() =>
  tab.value === 'prompts'
    ? t.value.settingsPage.machineScope
    : [t.value.settingsPage.folderScope, environment.environment?.name].filter(Boolean).join(' · ')
)

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const at = TABS.indexOf(tab.value)
  const next = TABS[(at + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length]!
  tab.value = next
  ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
}

/** Wartet, bis ein Element da ist. */
async function until<T extends HTMLElement = HTMLElement>(selector: string): Promise<T | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++)
    await new Promise((resolve) => setTimeout(resolve, 25))
  return document.querySelector<T>(selector)
}

async function typeScenario(text: string | undefined, openDefault: boolean): Promise<void> {
  await nextTick()
  if (text !== undefined) {
    const field = await until<HTMLTextAreaElement>('.prompt-text-field')
    if (!field) return
    field.value = text
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    document.querySelector<HTMLButtonElement>('.prompt-save')?.click()
  }
  if (openDefault) (await until<HTMLDetailsElement>('.prompt-default'))?.setAttribute('open', '')
}

watch(
  state,
  async (name) => {
    const scenario = SCENARIOS[name] ?? SCENARIOS['vorgabe']!
    const texts = load ? { ...LOAD, ...scenario.data?.file?.texts } : scenario.data?.file?.texts
    fake.apply({ file: { texts: texts ?? {} }, ...(isOn('nicht-gespeichert') && { unsaved: true }) })
    await promptTexts.load()
    tab.value = scenario.tab ?? 'prompts'
    selected.value = scenario.select
    language.value = scenario.language
    filter.value = scenario.filter ?? ''
    round.value++
    document.querySelector('.settings-page')?.scrollTo({ top: 0 })
    if (tab.value === 'prompts') await typeScenario(scenario.type, scenario.openDefault ?? false)
  },
  { immediate: true }
)
</script>

<template>
  <div class="clickdummy-frame">
    <section class="settings-page" data-section="workflow-templates" aria-labelledby="templates-title">
      <div class="settings-page-inner">
        <header class="settings-page-head">
          <h1 id="templates-title" tabindex="-1">
            <span class="parent">{{ t.settingsPage.groups.workflow }} /</span>
            {{ t.settingsPage.sections['workflow-templates'] }}
          </h1>
          <span v-if="scope" class="scope">{{ scope }}</span>
        </header>

        <div class="templates-tabs segmented" role="tablist" :aria-label="words.tabsLabel" @keydown="keydown">
          <button
            v-for="key in TABS"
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

        <div
          :id="`templates-panel-${tab}`"
          class="templates-panel"
          role="tabpanel"
          :aria-labelledby="`templates-tab-${tab}`"
        >
          <ConfigTemplatesTab v-if="tab === 'templates'" />
          <PromptTextsTab
            v-else-if="tab === 'prompts'"
            :key="round"
            v-model:selected="selected"
            v-model:filter="filter"
            :language="language"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.clickdummy-frame {
  height: 100vh;
  background: var(--base);
}

.templates-tabs {
  align-self: flex-start;
  width: max-content;
  margin-bottom: 16px;
}

.templates-tabs button {
  min-height: 28px;
  padding: 3px 12px;
  font-size: var(--text-m);
}
</style>
