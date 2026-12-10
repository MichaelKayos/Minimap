import { computed, type Ref } from 'vue'
import type { TemplateEntry } from '../../../shared/workflow/templates'
import { createAltSubmit } from '../terminal/alt-submit'
import { useStartupStore } from '../stores/startup'
import { useWorkflowTemplatesStore } from '../stores/workflow-templates'
import type { TemplateChoice } from '../workflow/template-picker'
import { useMessages } from './use-i18n'

/**
 * Der Start nach dem Anlegen in „Neues Ticket“, „Neuer Bug“ und „Neues Feature“:
 * was der Haken gilt (ohne bereites Claude Code ist er aus, app-rahmen/32), die
 * Standard-Vorlage des Einstiegs, ob der Knopf ein Split-Button ist, und die Wahl,
 * mit der angelegt wird (Alt+Klick: „Neue Session“ mit Optionen, session-templates/11).
 */
export function useCreateStart(entry: TemplateEntry, startSession: Ref<boolean>) {
  const workflowTemplates = useWorkflowTemplatesStore()
  const startup = useStartupStore()
  const t = useMessages()
  const startNow = computed({
    get: () => startSession.value && !startup.sessionBlock,
    set: (value: boolean) => (startSession.value = value)
  })
  const template = computed(() => workflowTemplates.defaultTemplate(entry))
  const withTemplate = computed(() => startNow.value && !!template.value)
  const picker = computed(() => t.value.workflow.templates.picker)
  const alt = createAltSubmit()
  /** `picked` kommt aus der Auswahl der Vorlage; ohne sie gilt bei Alt+Klick „Mit Optionen“, sonst die Standard-Vorlage. */
  const choiceOf = (picked?: TemplateChoice): TemplateChoice | undefined =>
    picked ?? (alt.take() ? workflowTemplates.optionsChoice(entry) : undefined)
  return { startup, startNow, template, withTemplate, picker, alt, choiceOf }
}
