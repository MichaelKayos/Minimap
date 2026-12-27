/**
 * Lesbare Abschnitte des HTML-Exports für Kurztypen, deren Schlüssel ohne App niemand versteht (I15; Ticket 24).
 * Eine Komponente (Ticket 60) zeigt die Labels ihrer Definition statt der Feld- und Options-IDs, eine
 * Architekturentscheidung (`adr`, Ticket 53) die Wörter des Katalogs. Rein; jeder Text des Agenten ist maskiert.
 * Passt ein Inhalt nicht zur erwarteten Form, gibt es keinen lesbaren Abschnitt und der Export zeigt den Baum wie
 * im JSON (`html.ts`). Das JSON selbst bleibt unverändert.
 */
import * as v from 'valibot'
import type { InteractionAdrMessages } from '../../i18n/de/interaction-adr'
import type { InteractionComponentMessages } from '../../i18n/de/interaction-component'
import { isRecord } from '../../util/as-object'
import { escapeHtml } from './escape'

/** Die Wörter der lesbaren Abschnitte aus dem Katalog der Interaktionen. */
export interface ReadableWords {
  adr: InteractionAdrMessages
  component: InteractionComponentMessages
}

const named = v.object({ id: v.string(), label: v.string() })

const componentSchema = v.object({
  inputs: v.optional(v.object({ subject: v.string() })),
  definition: v.object({
    title: v.string(),
    version: v.number(),
    fields: v.array(v.object({ id: v.string(), label: v.string(), options: v.optional(v.array(named)) }))
  })
})

const adrSchema = v.object({
  subject: v.string(),
  options: v.array(v.object({ id: v.string(), label: v.string(), cost: v.string() })),
  model: v.optional(v.object({ version: v.number(), revision: v.string() }))
})

type Labels = ReadonlyMap<string, string>

const text = (value: string) => escapeHtml(value)
const row = (label: string, body: string) => `<dt>${escapeHtml(label)}</dt><dd>${body}</dd>`
const list = (items: readonly string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`

/** Ein Wert mit den Labels seiner Optionen; was keine Option ist, steht als Text da. */
function valueOf(value: unknown, options: Labels | undefined): string {
  if (Array.isArray(value)) return list(value.map((entry) => valueOf(entry, options)))
  if (value === null || value === undefined) return '<span class="empty">–</span>'
  const raw = typeof value === 'string' ? value : JSON.stringify(value)
  return text(options?.get(raw) ?? raw)
}

const labelsOf = (items: readonly { id: string; label: string }[]): Labels =>
  new Map(items.map((item) => [item.id, item.label]))

function componentContent(content: v.InferOutput<typeof componentSchema>, words: ReadableWords): string {
  const { definition, inputs } = content
  const fields = definition.fields.map((field) =>
    row(field.label, field.options ? list(field.options.map((option) => text(option.label))) : '–')
  )
  return [
    `<h3>${escapeHtml(words.component.heading(definition.title, definition.version))}</h3>`,
    ...(inputs ? [`<p>${escapeHtml(inputs.subject)}</p>`] : []),
    `<dl>${fields.join('')}</dl>`
  ].join('')
}

function componentAnswer(content: v.InferOutput<typeof componentSchema>, payload: unknown): string | undefined {
  const values = isRecord(payload) && isRecord(payload['values']) ? payload['values'] : undefined
  if (!values) return undefined
  const rows = content.definition.fields.flatMap((field) =>
    field.id in values ? [row(field.label, valueOf(values[field.id], field.options && labelsOf(field.options)))] : []
  )
  return `<dl>${rows.join('')}</dl>`
}

function adrContent(content: v.InferOutput<typeof adrSchema>, words: ReadableWords): string {
  const { adr } = words
  const options = content.options.map(
    (option) => `<strong>${escapeHtml(option.label)}</strong> · ${escapeHtml(adr.cost(option.cost))}`
  )
  const model = content.model ? adr.model(content.model.version, content.model.revision) : adr.noModel
  return [
    `<p><strong>${escapeHtml(content.subject)}</strong></p>`,
    `<p class="meta">${escapeHtml(model)}</p>`,
    `<h3>${escapeHtml(adr.record.options)}</h3>`,
    list(options)
  ].join('')
}

function adrAnswer(content: v.InferOutput<typeof adrSchema>, payload: unknown, words: ReadableWords) {
  if (!isRecord(payload) || typeof payload['optionId'] !== 'string') return undefined
  const { record } = words.adr
  const options = labelsOf(content.options)
  const revisit = payload['revisit']
  return `<dl>${[
    row(record.decision, valueOf(payload['optionId'], options)),
    row(record.reason, valueOf(payload['reason'], undefined)),
    row(record.revisit, typeof revisit === 'string' && revisit !== '' ? text(revisit) : text(record.revisitOpen))
  ].join('')}</dl>`
}

/** Ein lesbarer Typ: der Abschnitt seines Inhalts und, je Antwort, ihre Zeilen. */
interface Readable {
  content: string
  answer(payload: unknown): string | undefined
}

/** Der lesbare Abschnitt eines Inhalts, wenn sein Typ einen hat und er die erwartete Form hat. */
export function readableOf(content: Readonly<Record<string, unknown>>, words: ReadableWords): Readable | undefined {
  if (content['type'] === 'component') {
    const read = v.safeParse(componentSchema, content)
    if (!read.success) return undefined
    return { content: componentContent(read.output, words), answer: (payload) => componentAnswer(read.output, payload) }
  }
  if (content['type'] === 'adr') {
    const read = v.safeParse(adrSchema, content)
    if (!read.success) return undefined
    return { content: adrContent(read.output, words), answer: (payload) => adrAnswer(read.output, payload, words) }
  }
  return undefined
}
