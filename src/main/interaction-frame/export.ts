/**
 * Der Export einer Interaktion im App-Rahmen (agent-driven-interactions/24; Q35, Q40; sicherheit.md „explizite
 * App-Aktionen für Export“): Vorschau und Export einer gemerkten Fassung als HTML, PDF, PNG oder JSON.
 *
 * - Die Vorschau liest nur: was die Auswahl anbieten kann, ob die Fassung aktiven Inhalt hat, die Grenzen ohne App
 *   und welche Formate gehen. Sie steht vor dem Export, damit nichts davon erst in der Datei auffällt.
 * - Der Export baut den Stand aus der gemerkten Fassung im Hauptprozess (`exportDocumentOf`), nie aus Daten der
 *   Oberfläche; JSON ist der Stand, HTML entsteht aus ihm, PDF und PNG aus genau diesem HTML.
 * - Erst danach fragt der Speicherdialog nach dem Ziel. Abbrechen schreibt nichts; geschrieben wird atomar
 *   (`ExportFiles`), ein Fehler lässt eine bestehende Datei unverändert. Ins Projekt kommt so nur, was der Nutzer
 *   dort ausdrücklich ablegt (Q35).
 *
 * - Eine Architekturansicht (Ticket 52) bietet dazu `svg` (eine Sicht) und `model` (das Modell als JSON) an; ihr HTML
 *   trägt Sicht, Belege und Hinweise als Offline-Bericht (`export/architecture.ts`).
 *
 * Welche Frage zum Fenster gehört, prüft die Route.
 */
import type { CheckpointView } from '../../shared/interactions/checkpoint'
import {
  architectureModelOf,
  architectureReportHtml,
  c4Svg,
  exportViewOf,
  modelExportJson
} from '../../shared/interactions/export/architecture'
import {
  exportDocumentOf,
  exportFileName,
  exportJson,
  exportOfferOf,
  EXPORT_EXTENSIONS,
  NOTHING_PRIVATE,
  type ExportFormat,
  type ExportPreview,
  type ExportReason,
  type ExportRefusal,
  type ExportSelection
} from '../../shared/interactions/export/document'
import { exportHtml, type ExportDocumentWords } from '../../shared/interactions/export/html'
import type { InteractionId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredVersion } from '../../shared/interactions/versions'
import type { ExportFiles, ExportRenderer } from '../ports/interaction-export'

interface ExportParts<Page> {
  /** Die gemerkten Fassungen der Frage (Ticket 17). */
  versions(id: InteractionId): readonly StoredVersion[]
  /** Die Ansicht mit den Quizversuchen (Ticket 28). */
  viewOf(id: InteractionId): CheckpointView | undefined
  /** PDF und PNG; ohne bietet der Export nur HTML und JSON an. */
  renderer?: ExportRenderer | undefined
  /** Das atomare Schreiben; ohne gibt es keinen Export. */
  files?: ExportFiles | undefined
  /** Der Speicherdialog über dem Fenster; `null`: abgebrochen. Ohne gibt es keinen Export. */
  chooseTarget?: ((page: Page, suggestion: { name: string; extension: string }) => Promise<string | null>) | undefined
  words(): ExportDocumentWords
  now(): number
}

interface ExportRequest {
  version: number
  format: ExportFormat
  selection: ExportSelection
  /** Nur Architekturansicht: die Sicht für SVG und Bericht; ohne die Ausgangssicht. */
  viewId?: string | undefined
}

type ExportDone = { status: 'written' | 'cancelled' } | ExportRefusal<ExportReason>

/** Das Ziel mit der Endung des Formats; der Dialog hängt sie nicht überall an (Linux, I20). */
function withExtension(target: string, extension: string): string {
  return target.toLowerCase().endsWith(`.${extension}`) ? target : `${target}.${extension}`
}

/** Die gemerkte Fassung; die gezeigte auch dann, wenn der Verlauf sie nicht lesen kann. */
function storedOf(interaction: Interaction, stored: readonly StoredVersion[], version: number, now: number) {
  const found = stored.find((item) => item.version === version)
  if (found || version !== interaction.version) return found
  const { content, title, mainAction, schema, restoredFrom } = interaction
  return {
    version,
    content,
    savedAt: now,
    ...(title !== undefined && { title }),
    ...(mainAction !== undefined && { mainAction }),
    ...(schema && { schema }),
    ...(restoredFrom !== undefined && { restoredFrom })
  } satisfies StoredVersion
}

export function createInteractionExport<Page>(parts: ExportParts<Page>) {
  const formats = (content: StoredVersion['content']): ExportFormat[] => [
    ...(parts.renderer ? (['html', 'pdf', 'png', 'json'] as const) : (['html', 'json'] as const)),
    ...(architectureModelOf(content) ? (['svg', 'model'] as const) : [])
  ]

  /** Was die Auswahl zur Fassung `version` anbietet und was der Export vorab nennt. */
  function preview(interaction: Interaction, version: number): ExportPreview | Refusal<'invalid_input'> {
    const stored = storedOf(interaction, parts.versions(interaction.id), version, parts.now())
    if (!stored) return refuse('invalid_input', '/version')
    const view = parts.viewOf(interaction.id)
    const document = exportDocumentOf({ interaction, stored, view, selection: NOTHING_PRIVATE, exportedAt: 0 })
    return {
      offer: exportOfferOf(interaction, stored, view),
      limits: document.limits,
      ...(document.active && { active: document.active }),
      formats: formats(stored.content)
    }
  }

  /** Die Bytes der Datei: JSON und HTML aus dem Stand, PDF und PNG aus seinem HTML, SVG und Modell aus dem Modell. */
  async function bytesOf(texts: Readonly<Record<'html' | 'json' | 'svg' | 'model', string>>, format: ExportFormat) {
    if (format === 'pdf' || format === 'png')
      return parts.renderer ? parts.renderer.render(texts.html, format) : refuse('unsupported', '/format')
    return { bytes: new TextEncoder().encode(texts[format]) }
  }

  /** Bericht, SVG und Modell einer Architekturansicht; leer bei jedem anderen Typ; oder die unbekannte Sicht. */
  async function architectureTexts(content: StoredVersion['content'], viewId: string | undefined) {
    const model = architectureModelOf(content)
    if (!model) return { appendix: '', svg: '', model: '' }
    const shown = exportViewOf(model, viewId)
    if (!shown) return refuse('invalid_input', '/viewId')
    const words = parts.words().architecture
    const [appendix, svg] = await Promise.all([architectureReportHtml(model, shown, words), c4Svg(model, shown, words)])
    if (appendix === undefined || svg === undefined) return refuse('invalid_input', '/viewId')
    return { appendix, svg, model: modelExportJson(model) }
  }

  /** Baut den Stand, stellt ihn dar und schreibt ihn erst nach der Wahl des Ziels. */
  async function run(interaction: Interaction, request: ExportRequest, page: Page): Promise<ExportDone> {
    const { files, chooseTarget } = parts
    if (!files || !chooseTarget) return refuse('unavailable')
    const exportedAt = parts.now()
    const stored = storedOf(interaction, parts.versions(interaction.id), request.version, exportedAt)
    if (!stored) return refuse('invalid_input', '/version')
    if (!formats(stored.content).includes(request.format)) return refuse('unsupported', '/format')
    const architecture = await architectureTexts(stored.content, request.viewId)
    if ('reason' in architecture) return architecture
    const view = parts.viewOf(interaction.id)
    const document = exportDocumentOf({ interaction, stored, view, selection: request.selection, exportedAt })
    const html = exportHtml(document, parts.words(), architecture.appendix)
    const texts = { html, json: exportJson(document), svg: architecture.svg, model: architecture.model }
    const rendered = await bytesOf(texts, request.format)
    if ('reason' in rendered) return rendered
    const extension = EXPORT_EXTENSIONS[request.format]
    const target = await chooseTarget(page, { name: exportFileName(document, request.format), extension })
    if (target === null) return { status: 'cancelled' }
    const written = await files.write(withExtension(target, extension), rendered.bytes)
    return 'reason' in written ? written : { status: 'written' }
  }

  return { preview, run }
}

export type InteractionExport<Page> = ReturnType<typeof createInteractionExport<Page>>
