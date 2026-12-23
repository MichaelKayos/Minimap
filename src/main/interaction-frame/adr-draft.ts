/**
 * Die Entwurfsquelle einer Architekturentscheidung (agent-driven-interactions/53) für `DRAFT_SOURCES` in
 * `document-drafts.ts`: Aus der gesendeten Antwort der gezeigten Fassung wird ein markierter Abschnitt in der ADR-Datei
 * des Inhalts (`content.document.path`, `adr-record.ts`). Bis zur Bestätigung der Vorschau bleibt der ADR ein
 * Entwurf; eine Antwort, ein Abbruch (`declined`) oder ein Ablauf schreibt nichts.
 *
 * Nennt der Inhalt ein Modell (`content.model`), prüft die Quelle es bei jeder Vorschau und jedem Schreiben erneut:
 * Die Frage `architecture` muss derselben Session in derselben Umgebung gehören (sonst `unauthorized`, ohne zu verraten,
 * ob es sie gibt) und noch genau die Fassung mit dem Quellstand zeigen, auf die sich die Entscheidung stützt. Hat der
 * Nutzer oder der Agent das Modell inzwischen geändert, ist das `conflict` an `/model`: Die Referenz ist veraltet, es
 * wird nichts geschrieben. Ein verknüpftes Ticket ist kein Ziel eines ADR (`unsupported`).
 */
import type { DocumentDraft } from '../../shared/interactions/document-draft'
import type { DocumentTarget } from '../../shared/interactions/document-target'
import { adrAnswerOf, adrRecordOf, type AdrRecordWords } from '../../shared/interactions/adr-record'
import type { Interaction } from '../../shared/interactions/interaction'
import { adrContentOf, type AdrModel } from '../../shared/interactions/quick/adr'
import { refuse, type Refusal } from '../../shared/interactions/reasons'

type AdrDraftRefusal = Refusal<'unsupported' | 'conflict' | 'unauthorized' | 'unavailable'>

/** Was die Quelle braucht: die Wörter des Abschnitts und die gespeicherte Frage zu einer ID. */
export interface AdrDraftParts {
  record: AdrRecordWords
  modelOf(interactionId: string): Interaction | undefined
}

/** Warum das genannte Modell nicht mehr trägt; `undefined`, wenn es genau so noch gezeigt wird. */
function modelProblem(
  interaction: Interaction,
  model: AdrModel,
  modelOf: AdrDraftParts['modelOf']
): AdrDraftRefusal | undefined {
  const shown = modelOf(model.interactionId)
  const own =
    shown?.content.type === 'architecture' &&
    shown.owner.environmentId === interaction.owner.environmentId &&
    shown.owner.sessionId === interaction.owner.sessionId
  if (!shown || !own) return refuse('unauthorized', '/model')
  const current = shown.version === model.version && shown.content['revision'] === model.revision
  return current ? undefined : refuse('conflict', '/model')
}

/** Der Entwurf des ADR; `undefined`, wenn die Frage keine Architekturentscheidung ist. */
export function adrDraft(
  interaction: Interaction,
  version: number,
  words: { adr?: AdrDraftParts },
  target: DocumentTarget | undefined
): DocumentDraft | AdrDraftRefusal | undefined {
  const content = adrContentOf(interaction.content)
  if (!content) return undefined
  if (target) return refuse('unsupported', '/target')
  if (!content.document) return refuse('unsupported', '/document/path')
  const answer = adrAnswerOf(interaction.events, version)
  if (!answer) return refuse('conflict', '/version')
  if (!words.adr) return refuse('unavailable')
  const stale = content.model && modelProblem(interaction, content.model, words.adr.modelOf)
  if (stale) return stale
  const lines = adrRecordOf(content, answer, version, words.adr.record)
  if (!lines) return refuse('conflict', '/version')
  // Ein Abschnitt je Frage: Eine erneute Übernahme ersetzt ihn, statt einen zweiten anzuhängen.
  return { kind: 'adr', path: content.document.path, key: `interaction:${interaction.id}`, lines }
}
