/**
 * Eine mitgelieferte Vorlage für einen Autopiloten: ein vollständiger Workflow mit Auslöser, Filter und Eingaben am
 * Start. Wer sie einrichtet, bekommt einen eigenen Workflow daraus; ihre Rechte zeigt der Dialog vor dem Einschalten.
 * Die Vorlagen bringt eine Erweiterung mit, deren Ereignisse sie brauchen (Behälter `autopilotTemplates`).
 */
import type { Language } from '../i18n'
import type { PromptTextOf } from '../prompts/text-of'
import type { WorkflowDefinition } from './model'

export interface AutopilotTemplate {
  readonly id: string
  readonly name: string
  readonly definition: WorkflowDefinition
}

/** Die Vorlagen in der Sprache der App; ihre Aufträge sind die wirksamen Prompttexte (ADR 0046). */
export type AutopilotTemplatesOf = (language: Language, text: PromptTextOf) => readonly AutopilotTemplate[]
