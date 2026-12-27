/**
 * Der Abschnitt einer Architekturentscheidung in ihrer ADR-Datei (agent-driven-interactions/53, Q45): Betreff, Status,
 * Modellstand, alle Varianten mit ihrem Nachteil, die gewählte mit Nachteil, Begründung und Wiedervorlage. Rein und
 * ohne Wurf; geschrieben wird nur nach der Änderungsvorschau (`main/interaction-frame/adr-draft.ts`).
 *
 * Der Abschnitt hängt an der gesendeten Antwort einer Fassung, nie an einer Auswahl im Rahmen: Dieselbe Antwort ergibt
 * denselben Abschnitt. Fremder Text (Betreff, Varianten, Begründung) steht als eine Zeile (`plainLine`) und kann
 * keine Markierung der App schließen.
 */
import * as v from 'valibot'
import { plainLine } from './document-section'
import type { InteractionEvent } from './events'
import type { AdrContent, AdrModel } from './quick/adr'

/** Die Wörter des Abschnitts in der Sprache der App (Katalog `interactions.adr.record`). */
export interface AdrRecordWords {
  status(version: number): string
  model(version: number, revision: string): string
  noModel: string
  options: string
  option(label: string, cost: string): string
  chosen(label: string, cost: string): string
  decision: string
  cost(text: string): string
  reason: string
  revisit: string
  revisitOpen: string
}

/** Die gesendete Antwort, wie sie im Ereignis steht (geprüft beim Senden); `revisit` darf leer sein. */
const adrAnswerSchema = v.object({ optionId: v.string(), reason: v.string(), revisit: v.string() })
type AdrAnswer = v.InferOutput<typeof adrAnswerSchema>

/** Die letzte Antwort der Fassung `version`; `undefined`, wenn es keine gibt. */
export function adrAnswerOf(events: readonly InteractionEvent[], version: number): AdrAnswer | undefined {
  const sent = events.findLast((event) => event.version === version && event.kind === 'answer')
  const read = sent && v.safeParse(adrAnswerSchema, sent.payload)
  return read?.success ? read.output : undefined
}

/** Der Modellstand als Zeile; ohne Modell sagt die Zeile das. */
const modelLine = (model: AdrModel | undefined, words: AdrRecordWords): string =>
  model ? words.model(model.version, plainLine(model.revision)) : words.noModel

/**
 * Die Zeilen des Abschnitts; `undefined`, wenn die Antwort keine angebotene Variante nennt (die Fassung passt nicht
 * zur Antwort).
 */
export function adrRecordOf(
  content: AdrContent,
  answer: AdrAnswer,
  version: number,
  words: AdrRecordWords
): string[] | undefined {
  const chosen = content.options.find((option) => option.id === answer.optionId)
  if (!chosen) return undefined
  const revisit = plainLine(answer.revisit)
  return [
    `## ${plainLine(content.subject)}`,
    '',
    words.status(version),
    modelLine(content.model, words),
    '',
    `### ${words.options}`,
    '',
    ...content.options.map((option) =>
      (option === chosen ? words.chosen : words.option)(plainLine(option.label), plainLine(option.cost))
    ),
    '',
    `### ${words.decision}`,
    '',
    plainLine(chosen.label),
    '',
    words.cost(plainLine(chosen.cost)),
    '',
    `### ${words.reason}`,
    '',
    plainLine(answer.reason),
    '',
    `### ${words.revisit}`,
    '',
    revisit || words.revisitOpen
  ]
}
