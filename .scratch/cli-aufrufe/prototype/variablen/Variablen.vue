<script setup lang="ts">
/**
 * Der Rahmen des Clickdummys cli-aufrufe/37: die Seite Einstellungen mit dem Abschnitt „Workflow / Vorlagen“ in der
 * Spalte von 860 px (`settings-page.css`, `data-section="workflow-templates"`). Nur der Rahmen kennt den Clickdummy:
 * Ein Zustand wählt Reiter, Kontext und Filter und springt, wo verlangt, zu einer Variable. Im Reiter „Vorlagen“
 * hängt er die Liste der Variablen unter den Prompt der echten `ConfigTemplatesTab.vue` (Teleport), weil sie dort
 * keinen Platz hat; beim Bau (38) steht `TemplatePromptVariables.vue` in der Komponente selbst.
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { TemplateUseId } from '@src/shared/template-variables/types'
import { templateEntries, type TemplateEntry } from '@src/shared/workflow/templates'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { api } from '@src/renderer/src/app/api'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import '@src/renderer/src/components/settings/settings-page.css'
import { useClickdummy } from '@clickdummy/kit'
import { contextOf, DRAFT_TEMPLATE, ticketTitleOf } from './daten'
import { SCENARIOS } from './zustaende'
import type { TemplatesTab } from './variable-view'
import SettingsTemplatesTabs from './SettingsTemplatesTabs.vue'
import TemplatePromptVariables from './TemplatePromptVariables.vue'

const { state, load, language } = useClickdummy()
const t = useMessages()
const section = useTemplateRef('section')

// Was in der App das Board beim Öffnen der Umgebung liest (`workflow-board.ts`): Konfiguration und Vorlagen.
const workflowState = useWorkflowStateStore()
const workflowTemplates = useWorkflowTemplatesStore()
const ready = Promise.all([api.workflow.config(), api.workflow.templates()]).then(([config, lists]) => {
  workflowState.useConfigState(config)
  workflowTemplates.templateLists = lists
})

const scenario = computed(() => SCENARIOS[state.value] ?? SCENARIOS['katalog']!)
const context = computed(() => contextOf(scenario.value.context, language, load))
const tab = ref<TemplatesTab>('variables')
const query = ref('')
const use = ref<TemplateUseId | ''>('')

watch(
  state,
  async () => {
    const next = scenario.value
    tab.value = next.tab
    query.value = next.query ?? ''
    use.value = next.use ?? ''
    document.querySelector('[data-flash]')?.removeAttribute('data-flash')
    window.scrollTo({ top: 0 })
    await nextTick()
    await until('.settings-templates')
    if (next.reveal) await section.value?.reveal(next.reveal, true)
    if (next.tab === 'templates') await ready.then(openDraftTemplate)
  },
  { immediate: true, flush: 'post' }
)

/** Wartet, bis ein Element da ist. */
async function until<T extends HTMLElement = HTMLElement>(selector: string): Promise<T | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++)
    await new Promise((resolve) => setTimeout(resolve, 25))
  return document.querySelector<T>(selector)
}

/** Wählt die Vorlage „Ticket mit Branch“ in der Liste, wie ein Nutzer. */
async function openDraftTemplate(): Promise<void> {
  await until('.template-item')
  const name = DRAFT_TEMPLATE[language]
  const item = [...document.querySelectorAll<HTMLButtonElement>('.template-item')].find(
    (button) => button.querySelector('.item-name')?.textContent?.trim() === name
  )
  if (item?.getAttribute('aria-current') !== 'true') item?.click()
}

// Die Liste unter dem Prompt: Ziel, Text und Einstiege aus dem DOM der echten Komponente.
const host = ref<HTMLElement>()
const prompt = ref('')
const entries = ref<TemplateEntry[]>([])
const timer = setInterval(() => {
  const field = document.querySelector<HTMLTextAreaElement>('#template-prompt')
  if (!field) return void (host.value = undefined)
  let target = field.parentElement?.querySelector<HTMLElement>(':scope > .prompt-variables-host') ?? null
  if (!target) {
    target = document.createElement('div')
    target.className = 'prompt-variables-host'
    field.after(target)
  }
  host.value = target
  prompt.value = field.value
  const boxes = document.querySelectorAll<HTMLInputElement>('.entries input[type="checkbox"]')
  entries.value = templateEntries.filter((_, index) => boxes[index]?.checked)
}, 200)
onBeforeUnmount(() => clearInterval(timer))

const reveal = (id: string): void => void section.value?.reveal(id)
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
        </header>
        <SettingsTemplatesTabs
          ref="section"
          v-model:tab="tab"
          v-model:query="query"
          v-model:use="use"
          :context="context"
          :ticket="ticketTitleOf(context)"
          :repository="!!(context.git || context.worktree)"
        />
      </div>
    </section>
    <Teleport v-if="host && tab === 'templates'" :to="host">
      <TemplatePromptVariables :prompt="prompt" :entries="entries" @reveal="reveal" />
    </Teleport>
  </div>
</template>

<style scoped>
.clickdummy-frame {
  min-height: 100vh;
  background: var(--base);
}

/* Im Clickdummy rollt das Dokument statt der Seite, damit Bilder der ganzen Seite alles zeigen. */
.clickdummy-frame .settings-page {
  height: auto;
  overflow: visible;
}
</style>
