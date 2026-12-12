import { defaultConfig } from '@src/shared/workflow/config'
import type { Language } from '@src/shared/i18n'
import { type Feature, type Ticket, type WorkflowConfig } from '@src/shared/workflow/model'
import {
  boardSessionPrompt as fillBoard,
  featureSessionPrompt as fillFeature,
  sessionPrompt as fillTicket,
  type PromptFeature
} from '@src/shared/workflow/prompt'
import { ticket as buildTicket } from '@tests/unit/builders'

// Gemeinsamer Aufbau der Tests des Boards (board*.test.ts).

// Die Füllfunktionen nehmen den Text der Vorlage; diese Fälle füllen wie früher die Texte der Konfiguration.
export const sessionPrompt = (
  ticket: Ticket,
  feature: Feature | undefined,
  config: WorkflowConfig,
  language: Language
): string => fillTicket(config.prompt, ticket, feature, config, language)
export const featureSessionPrompt = (feature: PromptFeature, config: WorkflowConfig, language: Language): string =>
  fillFeature(config.featurePrompt, feature, language)
export const boardSessionPrompt = (
  feature: Pick<Feature, 'title' | 'path' | 'hasSpec'>,
  config: WorkflowConfig,
  language: Language
): string => fillBoard(config.boardPrompt, feature, language)

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
export const config = defaultConfig(
  titles,
  'P {{datei}} {{spec}} {{referenzen}}{{auftrag}} {{unbekannt}}',
  'F {{name}} {{ordner}} {{spec}} {{beschreibung}}{{x}}',
  'B {{name}} {{folder}} {{spezifikation}} {{y}}'
)

export function ticket(number: string, fields: Parameters<typeof buildTicket>[0] = {}): Ticket {
  return buildTicket({ path: `.scratch/f/issues/${number}-t.md`, feature: 'f', number, title: `T${number}`, ...fields })
}
