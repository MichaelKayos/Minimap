/**
 * Prüft die Antworten von Ollama mit Valibot (Rezept „Agentenanbieter“, Schritt 3). Ungültige Einträge fallen weg,
 * unbekannte Fähigkeiten auch; was fehlt, gilt als nicht vorhanden.
 */
import * as v from 'valibot'
import type { OllamaCapability, OllamaShow, OllamaTag } from '../../ports/ollama-api'

const known = v.picklist(['completion', 'tools', 'thinking'])
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const length = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
// Namen wie `qwen3:1.7b` oder `hf.co/nutzer/modell:q4`; nichts, was als Option oder Pfad gelesen werden könnte.
const modelName = v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/))

function capabilities(items: unknown): OllamaCapability[] | undefined {
  if (!Array.isArray(items)) return undefined
  const found = items.flatMap((item) => {
    const parsed = v.safeParse(known, item)
    return parsed.success ? [parsed.output] : []
  })
  return [...new Set(found)]
}

const versionReply = v.object({ version: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(64)) })

export function parseVersion(body: unknown): string | undefined {
  const parsed = v.safeParse(versionReply, body)
  return parsed.success ? parsed.output.version : undefined
}

const tag = v.object({
  name: modelName,
  size: v.optional(count, 0),
  capabilities: v.optional(v.unknown()),
  details: v.optional(v.object({ context_length: v.optional(v.unknown()) }))
})

function contextLength(value: unknown): number | undefined {
  const parsed = v.safeParse(length, value)
  return parsed.success ? parsed.output : undefined
}

function tagOf(item: unknown): OllamaTag[] {
  const parsed = v.safeParse(tag, item)
  if (!parsed.success) return []
  const { name, size, details } = parsed.output
  const found = capabilities(parsed.output.capabilities)
  const context = contextLength(details?.context_length)
  return [{ name, size, ...(found && { capabilities: found }), ...(context && { contextLength: context }) }]
}

export function parseTags(body: unknown): OllamaTag[] | undefined {
  const parsed = v.safeParse(v.object({ models: v.array(v.unknown()) }), body)
  return parsed.success ? parsed.output.models.flatMap(tagOf) : undefined
}

const show = v.object({
  capabilities: v.optional(v.unknown()),
  model_info: v.optional(v.record(v.string(), v.unknown()))
})

export function parseShow(body: unknown): OllamaShow | undefined {
  const parsed = v.safeParse(show, body)
  if (!parsed.success) return undefined
  const info = parsed.output.model_info ?? {}
  const family = info['general.architecture']
  const context = typeof family === 'string' ? contextLength(info[`${family}.context_length`]) : undefined
  return { capabilities: capabilities(parsed.output.capabilities) ?? [], ...(context && { contextLength: context }) }
}
