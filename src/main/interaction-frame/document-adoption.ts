/**
 * Die geprüfte Übernahme einer beantworteten Frage in ein Projektdokument (agent-driven-interactions/16, 38, Q45,
 * sicherheit.md „Bei einer Übernahme in die Projektdateien prüft die App Quelle, Ziel und Diff erneut“), nach dem
 * Muster der Einrichtung im Projekt (`mcp-endpoint/project/setup.ts`). Arten: Feature-Spezifikation, Ticket, ADR,
 * Konfiguration und Entscheidungsprotokoll (`document-target.ts`).
 *
 * - Quelle und Ziel baut `document-drafts.ts` aus der gesendeten Antwort der gezeigten Fassung, nie aus einem Entwurf.
 * - Ziel ist ein Pfad relativ zum Arbeitsordner der Session, ein verknüpftes Ticket relativ zur Umgebung (`target`);
 *   außerhalb liest und schreibt der Port nicht (`outside`).
 * - `preview` liest nur. `adopt` schreibt nur gegen den Stand, den die Vorschau zeigte (`files.update` mit
 *   `expect`); eine Änderung dazwischen ist `conflict`, ohne zu schreiben, und der Entwurf bleibt: Eine neue Vorschau
 *   zeigt ihn gegen den neuen Stand. Steht er schon so da, schreibt es nichts: Eine Wiederholung legt keinen zweiten
 *   Eintrag an. Geschrieben wird genau eine Datei, über die Temp-Datei des Ports (ganz oder gar nicht).
 * Ergebnisse statt Ausnahmen; die Gründe sind die des Vertrags.
 */
import type { AdoptionDone, AdoptionPreview } from '../../shared/interactions/document-draft'
import { draftedText } from '../../shared/interactions/document-draft'
import type { Interaction } from '../../shared/interactions/interaction'
import type { LinkTarget } from '../../shared/interactions/links'
import { refuse } from '../../shared/interactions/reasons'
import type { RecordWords } from '../../shared/interactions/quick/grilling-summary'
import type { TicketWords } from '../../shared/interactions/report-ticket'
import type { AdrRecordWords } from '../../shared/interactions/adr-record'
import { lineDiff } from '../../shared/util/line-diff'
import type { StyleRuleWords } from '../../shared/interactions/quick/style-rules'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import { draftOf, type DraftRefusal, type PlacedDraft } from './document-drafts'

/** Größer liest die Übernahme ein Dokument nicht (`unsupported`). */
const MAX_DOCUMENT_BYTES = 1_000_000

interface AdoptionParts {
  files: Pick<EnvironmentFiles, 'readText' | 'update'>
  /** Die Wörter des Abschnitts in der Sprache der App, je Aufruf gefragt. */
  words(): RecordWords
  /** Die Wörter der Designregeln einer Stilauswahl (Ticket 48); ohne übernimmt die App keine. */
  styleWords?(): StyleRuleWords
  /** Die Wörter des Folgeauftrags aus einem Bericht (Ticket 31), je Aufruf gefragt. */
  reportWords?(): TicketWords
  /** Die Wörter des ADR-Abschnitts (Ticket 53), je Aufruf gefragt. */
  adrWords?(): AdrRecordWords
  /** Die gespeicherte Frage zu einer ID, für den Modellstand eines ADR (Ticket 53). */
  interactionOf?(interactionId: string): Interaction | undefined
}

/** Ein Grund des Ports in den Worten des Vertrags. */
function reasonOf(reason: FileReason): DraftRefusal {
  if (reason === 'changed' || reason === 'exists' || reason === 'missing') return refuse('conflict', '/fileVersion')
  if (reason === 'outside') return refuse('unauthorized', '/document/path')
  if (reason === 'not-text' || reason === 'too-large' || reason === 'not-a-file')
    return refuse('unsupported', '/document/path')
  return refuse('unavailable')
}

/** Der Text nach dem Entwurf; eine Konfiguration, die kein JSON-Objekt ist, bleibt unberührt (`unsupported`). */
function afterOf(text: string | undefined, { draft }: PlacedDraft): string | DraftRefusal {
  const after = draftedText(text, draft)
  return typeof after === 'string' ? after : refuse('unsupported', '/document/path')
}

export function createDocumentAdoption({
  files,
  words,
  styleWords,
  reportWords,
  adrWords,
  interactionOf
}: AdoptionParts) {
  const adr = () => adrWords && interactionOf && { adr: { record: adrWords(), modelOf: interactionOf } }
  const placed = (interaction: Interaction, version: number, link: LinkTarget | undefined) =>
    draftOf(
      interaction,
      version,
      {
        record: words(),
        ...(styleWords && { style: styleWords() }),
        ...(reportWords && { report: reportWords() }),
        ...adr()
      },
      link
    )

  /** Der Text der Datei; `undefined`, wenn sie fehlt. */
  async function textOf({
    root,
    draft
  }: PlacedDraft): Promise<{ text: string | undefined; version: string | null } | DraftRefusal> {
    const read = await files.readText(root, draft.path, { maxBytes: MAX_DOCUMENT_BYTES })
    if (!('reason' in read)) return { text: read.text, version: read.version }
    return read.reason === 'missing' ? { text: undefined, version: null } : reasonOf(read.reason)
  }

  /** Die Änderungsvorschau: Art, Ziel, Fassung und der Diff vom gelesenen Stand zum Stand mit Entwurf. Liest nur. */
  async function preview(
    interaction: Interaction,
    version: number,
    link?: LinkTarget
  ): Promise<AdoptionPreview | DraftRefusal> {
    const plan = placed(interaction, version, link)
    if ('reason' in plan) return plan
    const read = await textOf(plan)
    if ('reason' in read) return read
    const after = afterOf(read.text, plan)
    if (typeof after !== 'string') return after
    return {
      kind: plan.draft.kind,
      path: plan.draft.path,
      version,
      fileVersion: read.version,
      diff: lineDiff(read.text ?? '', after),
      adopted: read.text === after
    }
  }

  /**
   * Schreibt den Entwurf nach Bestätigung, nur gegen `fileVersion` der gezeigten Vorschau (`null`: die Datei
   * fehlte). Steht er schon so da, schreibt es nichts und meldet `written: false`, auch bei einem anderen Stand.
   */
  async function adopt(
    interaction: Interaction,
    { version, fileVersion, target }: { version: number; fileVersion: string | null; target?: LinkTarget | undefined }
  ): Promise<AdoptionDone | DraftRefusal> {
    const plan = placed(interaction, version, target)
    if ('reason' in plan) return plan
    const current = await textOf(plan)
    if ('reason' in current) return current
    const after = afterOf(current.text, plan)
    if (typeof after !== 'string') return after
    if (current.text !== undefined && after === current.text) return { written: false }
    if (current.version !== fileVersion) return refuse('conflict', '/fileVersion')
    const result = await files.update(
      plan.root,
      plan.draft.path,
      (text: string | undefined) => {
        const next = draftedText(text, plan.draft)
        return typeof next !== 'string' || next === text ? undefined : next
      },
      fileVersion === null ? { expect: 'absent', create: true } : { expect: { version: fileVersion } }
    )
    if ('reason' in result) return reasonOf(result.reason)
    return { written: result.written }
  }

  return { preview, adopt }
}

export type DocumentAdoption = ReturnType<typeof createDocumentAdoption>
