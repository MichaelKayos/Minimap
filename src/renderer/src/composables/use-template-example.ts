/**
 * Der Kontext der Beispielwerte im Katalog der Vorlagenvariablen (cli-aufrufe/38): Umgebung, Datum, Branch und Basis
 * aus dem Hauptprozess (`templateVariables.example`, nur lesend), dazu das gewählte Ticket mit Feature und Epic, die
 * Konfiguration, die Sprache der App und der Standard-Anbieter aus den Stores. Bis die Antwort kommt, fehlen die Werte
 * aus dem Hauptprozess; die Zeilen stehen trotzdem schon da.
 */
import { computed, ref, shallowRef } from 'vue'
import type { TemplateExample } from '../../../shared/template-variables/types'
import { api } from '../app/api'
import { useSettingsStore } from '../stores/settings'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { exampleContext } from '../workflow/template-variables-view'
import { currentLanguage } from './use-i18n'

export function useTemplateExample() {
  const state = useWorkflowStateStore()
  const settings = useSettingsStore()
  const main = shallowRef<TemplateExample>()
  const answered = ref(false)
  api.templateVariables
    .example()
    .then((example) => (main.value = example))
    .catch(() => undefined)
    .finally(() => (answered.value = true))

  const context = computed(() =>
    exampleContext({
      main: main.value,
      config: state.config,
      tickets: state.tickets,
      features: state.features,
      ticketPath: state.ticketPath,
      language: currentLanguage(),
      provider: settings.values.defaultProvider
    })
  )
  return {
    context,
    /** Der Titel des gewählten Tickets; fehlt ohne. */
    ticket: computed(() => context.value.ticket?.title),
    /** Erst nach der Antwort „Kein Git-Repository“, nicht schon davor. */
    repository: computed(() => !answered.value || !!(main.value?.git ?? main.value?.worktree))
  }
}
