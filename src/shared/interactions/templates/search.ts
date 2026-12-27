/**
 * Die Suche im lokalen Katalog nach dem Ziel des Nutzers (Q68: „empfiehlt Darstellungen nach Anwendungsfall ohne
 * weiteren Modellaufruf“). Deterministisch: Jedes Wort der Anfrage zählt einen Treffer, wenn es mit einem
 * Suchwort, einem Wort des Titels oder der ID der Vorlage anfängt oder ein Suchwort mit ihm (Stamm „lern“ trifft
 * „lernen“, „learn“ trifft „learning“). Groß- und Kleinschreibung und Umlaute zählen nicht. Gleich viele Treffer
 * behalten die Reihenfolge des Katalogs; ohne Treffer bleibt eine Vorlage weg. Ohne Anfrage gilt der ganze
 * Katalog, das Ziel (`goal`) filtert in beiden Fällen.
 */
import type { InteractionTemplate, TemplateGoal } from './template'

/** Kürzer zählt ein Wort der Anfrage nicht; „a“ oder „to“ träfen sonst fast alles. */
const MIN_WORD = 3

/** Klein, ohne Umlaute und Akzente, ß als ss; so stehen auch die Suchwörter der Vorlagen. */
export const normalizeSearch = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('\u00df', 'ss').toLowerCase()

const wordsOf = (text: string): string[] =>
  normalizeSearch(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= MIN_WORD)

/** Erst ab so vielen Zeichen zählt ein Wortanfang; kürzere Wörter („and“, „des“, „vor“) müssen genau passen. */
const MIN_PREFIX = 4

const prefixOf = (prefix: string, word: string): boolean => prefix.length >= MIN_PREFIX && word.startsWith(prefix)

const hits = (word: string, terms: readonly string[]): boolean =>
  terms.some((term) => term === word || prefixOf(word, term) || prefixOf(term, word))

/** Wie viele Wörter der Anfrage diese Vorlage treffen. */
function scoreOf(template: InteractionTemplate, words: readonly string[]): number {
  const terms = [...template.keywords, ...wordsOf(template.title), template.id]
  return words.filter((word) => hits(word, terms)).length
}

/** Ob die Anfrage ein Wort enthält, das zählt; ohne eines gibt es keine Empfehlung. */
export const hasSearchWords = (query: string | undefined): boolean => wordsOf(query ?? '').length > 0

interface TemplateSearch {
  query?: string | undefined
  goal?: TemplateGoal | undefined
}

/** Die passenden Vorlagen, die beste zuerst. */
export function searchTemplates(
  templates: readonly InteractionTemplate[],
  { query, goal }: TemplateSearch
): InteractionTemplate[] {
  const inGoal = templates.filter((template) => goal === undefined || template.goal === goal)
  const words = wordsOf(query ?? '')
  if (words.length === 0) return inGoal
  return inGoal
    .map((template, index) => ({ template, index, score: scoreOf(template, words) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ template }) => template)
}
