/**
 * Die Quellen der Entwürfe einer Übernahme (agent-driven-interactions/38, Q45): Aus der gesendeten Antwort der
 * gezeigten Fassung baut eine Quelle Ziel und Inhalt, nie aus einem Entwurf im Rahmen und nie aus Text des Agenten,
 * den der Nutzer nicht gesehen hat. Heute die Fragerunde (Ticket 16): Markdown-Arten bekommen ihren Abschnitt aus
 * Schritten, Antworten und Katalogwörtern (`grilling-summary.ts`), eine Konfiguration die Werte der aktiven Antworten.
 * Weitere Quellen (Bericht 31, ADR 53) kommen als eigener Eintrag in `DRAFT_SOURCES` dazu; die Stilauswahl (48)
 * schreibt ihre Designregeln nach `DESIGN.md`.
 *
 * Statt des Dokuments, das der Inhalt nennt, darf der Nutzer ein verknüpftes Ticket wählen (Ticket 19, 38): Dessen
 * Pfad gilt relativ zur Umgebung wie auf dem Board, nicht zum Arbeitsordner des Laufs. Ein Feature ist kein Ziel.
 *
 * Das Ziel prüft die Quelle hier erneut (sicherheit.md): Art, Pfad und Sperrliste aus `document-target.ts`, auch
 * wenn der Inhalt schon beim Anlegen geprüft wurde.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { DocumentDraft } from '../../shared/interactions/document-draft'
import {
  fitsDocument,
  kindOf,
  documentTargetSchema,
  lockedTarget,
  type DocumentTarget
} from '../../shared/interactions/document-target'
import { frameQuestionOf } from '../../shared/interactions/frame-question'
import type { Interaction } from '../../shared/interactions/interaction'
import type { LinkTarget } from '../../shared/interactions/links'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { grillingAnswersOf } from '../../shared/interactions/quick/grilling'
import { grillingRecordOf, grillingValuesOf, type RecordWords } from '../../shared/interactions/quick/grilling-summary'
import {
  DESIGN_FILE,
  sentStyleOf,
  styleRuleLines,
  type StyleRuleWords
} from '../../shared/interactions/quick/style-rules'
import type { TicketWords } from '../../shared/interactions/report-ticket'
import { reportDraft } from './report-draft'
import { adrDraft, type AdrDraftParts } from './adr-draft'

export type DraftRefusal = Refusal<'unsupported' | 'conflict' | 'unauthorized' | 'unavailable'>

/** Ein Entwurf mit dem Ordner, auf den sich sein Pfad bezieht. */
export interface PlacedDraft {
  root: AbsolutePath
  draft: DocumentDraft
}

/** Was eine Quelle braucht, um ihren Entwurf zu bauen. */
interface DraftWords {
  record: RecordWords
  /** Die Wörter der Designregeln einer Stilauswahl (Ticket 48); ohne nimmt die Quelle keine an. */
  style?: StyleRuleWords
  /** Die Wörter des Folgeauftrags aus einem Bericht (Ticket 31). */
  report?: TicketWords
  /** Wörter und Modellabfrage einer Architekturentscheidung (Ticket 53). */
  adr?: AdrDraftParts
}

/**
 * Eine Quelle: ihr Entwurf, ein Grund, oder `undefined`, wenn die Frage nicht zu ihr gehört. `target` ersetzt das
 * Ziel aus dem Inhalt, wenn der Nutzer ein verknüpftes Ticket gewählt hat.
 */
type DraftSource = (
  interaction: Interaction,
  version: number,
  words: DraftWords,
  target: DocumentTarget | undefined
) => DocumentDraft | DraftRefusal | undefined

/** Der Arbeitsordner aus dem gespeicherten Besitzer einer Frage, als Wurzel des Ports. */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

/** Die beantwortete Fragerunde mit Dokument (Ticket 16, 38). */
const grillingDraft: DraftSource = (interaction, version, words, target) => {
  const frame = frameQuestionOf(interaction)?.grilling
  if (!frame) return undefined
  const document = target ?? frame.document
  if (!document) return refuse('unsupported')
  const sent = interaction.events.findLast((event) => event.version === version && event.kind === 'answer')
  const answers = sent && grillingAnswersOf(sent.payload)
  if (!answers) return refuse('conflict', '/version')
  const kind = kindOf(document)
  const key = `interaction:${interaction.id}`
  if (kind === 'config') {
    if (document.pointer === undefined) return refuse('unsupported', '/document/pointer')
    return { kind, path: document.path, pointer: document.pointer, value: grillingValuesOf(frame, answers) }
  }
  return { kind, path: document.path, key, lines: grillingRecordOf(frame, answers, words.record) }
}

/**
 * Die beantwortete Stilauswahl (Ticket 48): ihre Designregeln als markierter Abschnitt in `DESIGN.md` des
 * Arbeitsordners, oder im gewählten verknüpften Ticket. Das Ziel ist fest, nie ein Pfad des Agenten.
 */
const styleDraft: DraftSource = (interaction, version, words, target) => {
  const sent = sentStyleOf(interaction, version)
  if (sent === undefined) return undefined
  if (sent === null) return refuse('conflict', '/version')
  const path = target?.path ?? childEntry(ROOT_ENTRY, DESIGN_FILE)
  if (!path || !words.style) return refuse('unavailable')
  const kind = target ? kindOf(target) : 'spec'
  if (kind === 'config') return refuse('unsupported', '/target')
  const lines = styleRuleLines(sent.frame, sent.answer, words.style)
  return { kind, path, key: `interaction:${interaction.id}`, lines }
}

const DRAFT_SOURCES: readonly DraftSource[] = [grillingDraft, reportDraft, adrDraft, styleDraft]

/** Das Ziel noch einmal gegen Art und Sperrliste. */
function targetProblem(draft: DocumentDraft): DraftRefusal | undefined {
  if (lockedTarget(draft.path)) return refuse('unauthorized', '/document/path')
  return fitsDocument(draft.kind, draft.path) ? undefined : refuse('unsupported', '/document/path')
}

/** Das verknüpfte Ticket als Ziel; `null` für ein Feature oder einen Pfad, der kein Ticket ist. */
function linkedTicket(link: LinkTarget): DocumentTarget | null {
  if (link.kind !== 'ticket') return null
  const read = v.safeParse(documentTargetSchema, { kind: 'ticket', path: link.path })
  return read.success ? read.output : null
}

/** Der Arbeitsordner der Frage; für ein verknüpftes Ticket die Umgebung. */
function rootOf(interaction: Interaction, linked: boolean): PlacedDraft['root'] | undefined {
  const { environmentId, workdir } = interaction.owner
  const root = v.safeParse(rootSchema, linked ? environmentId : (workdir ?? environmentId))
  return root.success ? root.output : undefined
}

/**
 * Der Entwurf der gezeigten Fassung samt Ordner; eine andere Fassung als die gezeigte ist `conflict`. Mit `link` in
 * das verknüpfte Ticket statt in das Dokument des Inhalts.
 */
export function draftOf(
  interaction: Interaction,
  version: number,
  words: DraftWords,
  link?: LinkTarget
): PlacedDraft | DraftRefusal {
  if (interaction.version !== version) return refuse('conflict', '/version')
  const target = link && linkedTicket(link)
  if (target === null) return refuse('unsupported', '/target')
  const draft = DRAFT_SOURCES.reduce<DocumentDraft | DraftRefusal | undefined>(
    (found, source) => found ?? source(interaction, version, words, target),
    undefined
  )
  if (!draft) return refuse('unsupported')
  if ('reason' in draft) return draft
  const problem = targetProblem(draft)
  if (problem) return problem
  const root = rootOf(interaction, link !== undefined)
  return root ? { root, draft } : refuse('unavailable')
}
