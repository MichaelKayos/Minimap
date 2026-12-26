/**
 * Der Auftrag eines Starts ohne Dialog (cli-aufrufe/23): die Vorlage mit Ticket und Feature gefüllt, ihre Bausteine aus
 * dem Dienst der Prompttexte (`createPrompts`) mit den Abweichungen der Einstellungen.
 */
import { messagesFor, type Language } from '../../shared/i18n'
import { catalogueTexts } from '../../shared/prompts/text-of'
import type { PromptTextId } from '../../shared/prompts/texts/ids'
import { questionNote } from '../../shared/workflow/builtin-templates'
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

/** Der Worktree eines übergebenen Pull Requests und wohin seine Commits gehören (remote-control/24). */
export interface HandedPlace {
  worktree: string
  branch: string
  number: number
}

/** Wie der Agent fragt und wohin seine Commits gehören. Am übergebenen Pull Request wartet niemand auf eine Antwort. */
export function endNote(language: Language, place: HandedPlace | undefined, withoutWindow = false): string {
  if (!place) return questionNote(language, withoutWindow)
  return `${messagesFor(language).autopilot.pullNote(place.number, place.branch)}\n\n${questionNote(language, true)}`
}
