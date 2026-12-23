/**
 * Das HTML eines Exportstands (agent-driven-interactions/24; sicherheit.md „Für HTML-Export nur eigenständige
 * Ressourcen ohne App-Brücke, Rechte oder Geheimnisse bündeln“). Rein: aus `ExportDocument` und den Wörtern des
 * Katalogs wird eine eigenständige Seite ohne Skript, ohne fremde Ressource und mit gesperrter CSP. PDF und PNG
 * entstehen aus genau diesem Text, darum zeigen alle Formate denselben Stand (`<meta name="minimap-export">`).
 *
 * Jeder Text aus dem Inhalt des Agenten ist maskiert; der Inhalt steht als lesbarer Baum aus Listen da, die Schlüssel
 * wie im JSON. Eine Komponente und eine Architekturentscheidung stehen mit ihren Beschriftungen da (`readable.ts`).
 * Eine Custom-Seite steht ohne ihren Code und gekennzeichnet da.
 */
import type { InteractionExportMessages } from '../../i18n/de/interaction-export'
import type { InteractionMessages } from '../../i18n/de/interactions'
import type { ArchitectureExportWords } from './architecture'
import { EXPORT_FORMAT_NAME, type ExportDocument, type OfflineLimit } from './document'
import { escapeHtml } from './escape'
import { readableOf, type ReadableWords } from './readable'

/** Die Wörter, die die Datei braucht: aus dem Katalog des Exports und dem Statuswort der Interaktionen. */
export interface ExportDocumentWords {
  document: InteractionExportMessages['document']
  limitsLabel: string
  limits: Readonly<Record<OfflineLimit, string>>
  active: string
  activeWithheld: string
  state: Readonly<Record<ExportDocument['state'], string>>
  version: (version: number) => string
  /** Der Name ohne Titel. */
  untitled: string
  /** Sicht, Belege und Hinweise einer Architekturansicht (Ticket 52). */
  architecture: ArchitectureExportWords
  /** Beschriftungen lesbarer Kurztypen (I15). */
  readable: ReadableWords
}

/** Die Wörter der Datei aus den Katalogen des Exports und der Interaktionen in der gewählten Sprache. */
export function exportWordsOf(
  exportWords: InteractionExportMessages,
  words: Pick<
    InteractionMessages,
    'state' | 'version' | 'questionName' | 'architecture' | 'architectureReview' | 'adr' | 'componentUse'
  >
): ExportDocumentWords {
  const { document, limitsLabel, limits, active, activeWithheld } = exportWords
  const { elementKind, viewKind, assumption, stepped } = words.architecture
  const { view, evidenceHeading, findingsHeading, evidence, kinds, revision } = words.architectureReview
  return {
    document,
    limitsLabel,
    limits,
    active,
    activeWithheld,
    state: words.state,
    version: words.version,
    untitled: words.questionName(),
    architecture: {
      elementKind,
      viewKind,
      assumption,
      stepped,
      view,
      evidenceHeading,
      findingsHeading,
      evidence,
      kinds,
      revision
    },
    readable: { adr: words.adr, component: words.componentUse }
  }
}

/** Erlaubt nur eingebettete Stile und Bilder als `data:`; kein Skript, keine Verbindung, kein Rahmen, kein Formular. */
export const EXPORT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"

/** Tiefer schachtelt die Ansicht nicht; was darunter liegt, steht als JSON-Text da. */
const MAX_DEPTH = 12

function valueHtml(value: unknown, depth: number): string {
  if (value === null || value === undefined) return '<span class="empty">–</span>'
  if (typeof value !== 'object') return `<span>${escapeHtml(String(value))}</span>`
  if (depth >= MAX_DEPTH) return `<code>${escapeHtml(JSON.stringify(value))}</code>`
  if (Array.isArray(value)) {
    if (value.length === 0) return '<span class="empty">–</span>'
    return `<ol>${value.map((entry) => `<li>${valueHtml(entry, depth + 1)}</li>`).join('')}</ol>`
  }
  const entries = Object.entries(value)
  if (entries.length === 0) return '<span class="empty">–</span>'
  const rows = entries.map(([key, entry]) => `<dt>${escapeHtml(key)}</dt><dd>${valueHtml(entry, depth + 1)}</dd>`)
  return `<dl>${rows.join('')}</dl>`
}

/** Die Antworten; ein lesbarer Typ zeigt jede mit seinen Beschriftungen, sonst der Baum wie im JSON. */
function answersHtml(answers: NonNullable<ExportDocument['answers']>, readable: ReturnType<typeof readableOf>) {
  if (!readable) return valueHtml(answers, 0)
  // Eine freie Antwort (`custom_answer`) hat die Form des Typs nicht: Sie steht als Baum da, ihr Text bleibt.
  const rowsOf = (answer: (typeof answers)[number]) =>
    (answer.kind === 'answer' ? readable.answer(answer.payload) : undefined) ?? valueHtml(answer.payload, 0)
  return `<ol>${answers.map((answer) => `<li>${rowsOf(answer)}</li>`).join('')}</ol>`
}

const section = (heading: string, body: string) => `<section><h2>${escapeHtml(heading)}</h2>${body}</section>`

const STYLE = [
  'body{font:14px/1.5 system-ui,sans-serif;margin:32px auto;max-width:860px;padding:0 24px;color:#1d1d1f;background:#fff}',
  'h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:24px 0 8px}',
  '.meta{color:#555;margin:0}.active{border:1px solid #b45309;padding:8px 12px;border-radius:6px}',
  'dl{margin:0;display:grid;grid-template-columns:max-content 1fr;gap:2px 12px}dt{color:#555}dd{margin:0}',
  'ol{margin:0;padding-left:20px}.empty{color:#888}code{white-space:pre-wrap;overflow-wrap:anywhere}',
  'ul.limits{margin:0;padding-left:20px}figure{margin:0;overflow:auto}'
].join('')

const isoOf = (ms: number): string => new Date(ms).toISOString()

/**
 * Die eigenständige HTML-Seite des Exportstands. `appendix`: ein schon maskierter Abschnitt eines Typs, etwa Sicht,
 * Belege und Hinweise einer Architekturansicht (`architecture.ts`), nach dem Inhalt.
 */
export function exportHtml(document: ExportDocument, words: ExportDocumentWords, appendix = ''): string {
  const name = document.title ?? words.untitled
  const readable = readableOf(document.content, words.readable)
  // Das Statuswort gilt der gezeigten Fassung; eine frühere heißt nur so.
  const meta = [
    document.current ? words.state[document.state] : words.document.earlier,
    words.version(document.version),
    `${words.document.savedAt} ${isoOf(document.savedAt)}`,
    `${words.document.exportedAt} ${isoOf(document.exportedAt)}`
  ]
  const parts = [
    `<header><h1>${escapeHtml(name)}</h1><p class="meta">${meta.map(escapeHtml).join(' · ')}</p></header>`,
    ...(document.active
      ? [`<p class="active"><strong>${escapeHtml(words.active)}</strong> · ${escapeHtml(words.activeWithheld)}</p>`]
      : []),
    section(
      words.limitsLabel,
      `<ul class="limits">${document.limits.map((limit) => `<li>${escapeHtml(words.limits[limit])}</li>`).join('')}</ul>`
    ),
    appendix,
    section(words.document.content, readable?.content ?? valueHtml(document.content, 0)),
    ...(document.answers ? [section(words.document.answers, answersHtml(document.answers, readable))] : []),
    ...(document.quizAttempts ? [section(words.document.quizAttempts, valueHtml(document.quizAttempts, 0))] : []),
    ...(document.quizResults?.length ? [section(words.document.quizResults, valueHtml(document.quizResults, 0))] : [])
  ]
  return [
    '<!DOCTYPE html>',
    `<html lang="${escapeHtml(words.document.lang)}"><head><meta charset="utf-8">`,
    `<meta http-equiv="Content-Security-Policy" content="${EXPORT_CSP}">`,
    `<meta name="${EXPORT_FORMAT_NAME}" content="${escapeHtml(document.snapshot)}">`,
    `<title>${escapeHtml(name)}</title><style>${STYLE}</style></head>`,
    `<body>${parts.join('')}</body></html>`,
    ''
  ].join('\n')
}
