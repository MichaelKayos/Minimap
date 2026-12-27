/**
 * Die Texte des Katalogs, wie ein Weg sie nimmt (cli-aufrufe/22, ADR 0046): je Kennung der wirksame Text einer
 * Sprache, mit eingesetzten Bausteinen (`{{block.untrusted}}`). Ein Weg bekommt nur die Funktion `PromptTextOf`, nicht
 * den Dienst: im Hauptprozess aus `createPrompts` (mit den Abweichungen), in der Oberfläche aus dem Vertrag
 * (`viewTexts`), in Tests und ohne Dienst die Vorgaben (`catalogueTexts`).
 *
 * Platzhalter füllt der Weg am Text des Katalogs, bevor er Daten anhängt; eingesetzte Werte werden nicht noch einmal
 * gelesen, so bleibt ein `{{…}}` in den Daten stehen.
 */
import type { Language } from '../i18n'
import { replaceOnce } from '../template-variables/replace'
import { PROMPT_CATALOGUE } from './catalogue'
import { PROMPT_TEXT_SPECS, type PromptTextId } from './texts/ids'

export type PromptTextOf = (id: PromptTextId) => string

const PLACEHOLDER = /\{\{([^{}]+)\}\}/g

/**
 * Setzt die genannten Platzhalter ein, wörtlich und in einem Durchgang der einen Ersetzung (`replaceOnce`,
 * cli-aufrufe/35); andere bleiben stehen. Ein leerer Wert ist ein Wert: Leerraum davor bleibt. Welche Namen ein Text
 * tragen darf, sperrt der Katalog (`checkOverride`); Vorlagenvariablen gelten hier nicht.
 */
export function fillPlaceholders(text: string, values: Readonly<Record<string, string>>): string {
  return replaceOnce(text, new RegExp(PLACEHOLDER), (name) =>
    Object.hasOwn(values, name) ? { value: values[name]! } : undefined
  )
}

const isBlock = (name: string): name is PromptTextId =>
  name.startsWith('block.') && Object.hasOwn(PROMPT_TEXT_SPECS, name)

/** Aus den rohen Texten die Texte mit eingesetzten Bausteinen; ein unbekannter Baustein bleibt stehen. */
export function withBlocks(raw: (id: PromptTextId) => string): PromptTextOf {
  return (id) => raw(id).replace(PLACEHOLDER, (whole, name: string) => (isBlock(name) ? raw(name) : whole))
}

/** Die Vorgaben einer Sprache, ohne Abweichungen. */
export const catalogueTexts = (language: Language): PromptTextOf =>
  withBlocks((id) => PROMPT_CATALOGUE.texts[language][id])

/** Die Texte aus dem Vertrag `prompts.texts` in `language`; fehlt einer, gilt die Vorgabe. */
export function viewTexts(
  views: readonly { id: PromptTextId; language: Language; text: string }[],
  language: Language
): PromptTextOf {
  const own = new Map(views.filter((view) => view.language === language).map((view) => [view.id, view.text]))
  return withBlocks((id) => own.get(id) ?? PROMPT_CATALOGUE.texts[language][id])
}
