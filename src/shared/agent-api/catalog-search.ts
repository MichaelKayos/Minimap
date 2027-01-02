/**
 * Die Suche im Katalog der Agenten-API für `search-catalog` (agenten-zugriff/41, agent-experience/03): je Treffer nur
 * Kennung, ein Satz und das nötige Recht, die besten zuerst. Schemas und Gründe gibt allein `catalog.describe`; die
 * Antwort nennt diesen Schritt. Sie kennt nur, was der Aufrufer sieht, auch bei Zahlen und nahen Begriffen. Rein.
 */
import * as v from 'valibot'
import { GRANT_LEVELS } from './access'
import { toolNameOf, type AgentOperation, type OperationCatalog } from './define-operation'
import { catalogDescriptionOf } from './mcp-face'

/** So viele Treffer stehen in einer Antwort; die nächsten holt `skip`. */
export const SEARCH_HITS = 10
/** Ein Satz ist höchstens so lang; manche Beschreibung beginnt mit einer langen Aufzählung. */
const SENTENCE_MAX = 200
/** So viele nahe Begriffe nennt eine Suche ohne Treffer höchstens. */
const NEAR_MAX = 8

/** Die Antwort einer Suche. */
export const searchResult = v.object({
  operations: v.array(
    v.object({
      id: v.string(),
      /** Der erste Satz der Beschreibung aus `catalog.list`. */
      description: v.string(),
      access: v.picklist(GRANT_LEVELS),
      /** Nur an einem Strom: Den gibt es über MCP nicht. */
      kind: v.optional(v.literal('stream'))
    })
  ),
  /** So viele passen, auch die, die hier nicht stehen. */
  total: v.number(),
  /** Der nächste Schritt: wo die Schemas stehen, wie man weitere Treffer holt. */
  next: v.string(),
  /** Nur ohne Treffer: Wörter, mit denen die Suche etwas findet. */
  near: v.optional(v.array(v.string()))
})
type SearchResult = v.InferOutput<typeof searchResult>

/** Der erste Satz: bis zu einem Satzzeichen, nach dem etwas Neues beginnt; ein Punkt in `workflows.list` zählt nicht. */
export function firstSentence(text: string): string {
  const [sentence = text] = /^.*?[.!?](?=\s+[^\sa-z]|\s*$)/s.exec(text) ?? []
  if (sentence.length <= SENTENCE_MAX) return sentence
  const cut = sentence.slice(0, SENTENCE_MAX)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:(]+$/, '')} …`
}

/** Wie gut eine Operation passt: ein Wort in der Kennung (oder im Werkzeugnamen) zählt doppelt; 0 heißt gar nicht. */
function score({ id, description }: AgentOperation, words: readonly string[]): number {
  const [names, text] = [`${id} ${toolNameOf(id)}`.toLowerCase(), description.toLowerCase()]
  return words.reduce((sum, word) => sum + (names.includes(word) ? 2 : 0) + (text.includes(word) ? 1 : 0), 0)
}

/** Wie viele Buchstaben man ändern muss, um von `one` zu `other` zu kommen (Levenshtein). */
function distance(one: string, other: string): number {
  let row = Array.from({ length: other.length + 1 }, (_, index) => index)
  for (const [line, letter] of [...one].entries()) {
    const next = [line + 1]
    for (const [column, against] of [...other].entries())
      next.push(
        Math.min((next[column] ?? 0) + 1, (row[column + 1] ?? 0) + 1, (row[column] ?? 0) + (letter === against ? 0 : 1))
      )
    row = next
  }
  return row.at(-1) ?? 0
}

/** Ein Begriff liegt nah, wenn er mit denselben vier Buchstaben beginnt oder höchstens ein Drittel davon abweicht. */
function nearness(word: string, term: string): number {
  if (word.length >= 4 && term.startsWith(word.slice(0, 4))) return 1
  const steps = distance(word, term)
  return steps <= Math.floor(Math.min(word.length, term.length) / 3) ? 1 + steps : Infinity
}

/** Wörter aus Kennungen und Beschreibungen, die den gesuchten ähneln; ähnelt keines, die Bereiche des Katalogs. */
function nearTerms(available: OperationCatalog, words: readonly string[]): string[] {
  const terms = new Set(
    available.flatMap(({ id, description }) => `${id} ${description}`.toLowerCase().match(/[a-z]{3,}/g) ?? [])
  )
  const near = [...terms]
    .map((term) => ({ term, steps: Math.min(...words.map((word) => nearness(word, term))) }))
    .filter(({ steps }) => steps < Infinity)
    .toSorted((one, other) => one.steps - other.steps)
    .map(({ term }) => term)
  return near.length ? near.slice(0, NEAR_MAX) : [...new Set(available.map(({ id }) => id.split('.')[0] ?? id))]
}

/**
 * `catalog.describe` verlangt „Ansicht“ und fragt selbst nie danach (E184); `events.list` verlangt dieselbe Stufe und
 * fragt den Nutzer. Ohne diesen Hinweis stünde ein fremder Client ohne Erteilung in einer Sackgasse.
 */
export const ASK_FOR_VIEW =
  'It needs the access level view; if it answers no-access, run events.list once, which asks the human for it.'
const DESCRIBE =
  'Input schema and reasons of one: call-operation with {"operation":"catalog.describe","input":{"operation":"<id>"}}. ' +
  ASK_FOR_VIEW

function nextStep(total: number, skip: number, shown: number): string {
  if (!total) return 'Nothing matches. Search again with one of the words in near.'
  if (!shown) return `Only ${total} match; use a smaller skip.`
  const left = total - skip - shown
  return left > 0 ? `${DESCRIBE} ${left} more: same query with "skip":${skip + shown}, or use more words.` : DESCRIBE
}

/**
 * Die passenden Operationen ab `skip`, die besten zuerst; bei Gleichstand in der Folge des Katalogs. `catalog` ist der
 * ganze: Er übersetzt Werkzeugnamen in der Beschreibung zu Kennungen, wie in `catalog.list`.
 */
export function searchCatalog(
  { available, catalog }: { available: OperationCatalog; catalog: OperationCatalog },
  { query, skip = 0 }: { query: string; skip?: number | undefined }
): SearchResult {
  const words = [...new Set(query.toLowerCase().split(/\s+/))]
  const found = available
    .map((operation) => ({ operation, score: score(operation, words) }))
    .filter((hit) => hit.score > 0)
    .toSorted((one, other) => other.score - one.score)
  const operations = found.slice(skip, skip + SEARCH_HITS).map(({ operation }) => ({
    id: operation.id,
    description: firstSentence(catalogDescriptionOf(catalog, operation)),
    access: operation.access,
    ...(operation.kind === 'stream' && { kind: operation.kind })
  }))
  const total = found.length
  return {
    operations,
    total,
    next: nextStep(total, skip, operations.length),
    ...(total === 0 && { near: nearTerms(available, words) })
  }
}
