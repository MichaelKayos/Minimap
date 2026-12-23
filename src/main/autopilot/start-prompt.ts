/**
 * Der Auftrag eines Starts ohne Dialog (cli-aufrufe/23): die Vorlage mit Ticket und Feature gefüllt, ihre Bausteine aus
 * dem Dienst der Prompttexte (`createPrompts`) mit den Abweichungen der Einstellungen.
 */
import type { Language } from '../../shared/i18n'
import { catalogueTexts } from '../../shared/prompts/text-of'
import type { PromptTextId } from '../../shared/prompts/texts/ids'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { fillPrompt, type PromptSubject } from '../../shared/workflow/prompt'

/** Der Teil des Dienstes der Prompttexte, den der Start braucht. */
export interface StartPrompts {
  filled(id: PromptTextId, language: Language): string
}

/** Die gefüllte Vorlage; Bausteine aus dem Dienst der Prompttexte in der Sprache des Starts, ohne ihn die Vorgaben. */
export function filledPrompt(
  { prompts }: { prompts?: StartPrompts | undefined },
  text: string,
  subject: PromptSubject,
  config: WorkflowConfig,
  language: Language
): string {
  const texts = prompts ? (id: PromptTextId) => prompts.filled(id, language) : catalogueTexts(language)
  return fillPrompt(text, subject, config, language, texts)
}
