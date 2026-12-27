/**
 * Was ein fremder MCP-Server antwortet, mit Valibot gelesen (ollama-integration/11): fremde Daten. Werkzeuge mit
 * ungültigem Eintrag fallen weg; aus der Antwort eines Aufrufs wird Text für das Modell, `isError` wird `failed`.
 */
import * as v from 'valibot'
import { isRecord } from '../../../shared/util/as-object'
import type { McpCallResult, McpToolInfo } from '../../ports/mcp-client'

/** So lang ist der Text einer Antwort höchstens; ein kleines Modell braucht knappe Ausgaben (G8). */
export const MCP_TEXT_MAX = 20_000
const DESCRIPTION_MAX = 1024

const toolEntry = v.object({
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
  description: v.optional(v.string(), ''),
  inputSchema: v.custom<Record<string, unknown>>(isRecord)
})

/** Die gültigen Werkzeuge einer Seite von `tools/list`. */
export function toolsOf(raw: unknown): McpToolInfo[] {
  const list = isRecord(raw) && Array.isArray(raw['tools']) ? raw['tools'] : []
  return list.flatMap((item: unknown) => {
    const read = v.safeParse(toolEntry, item)
    if (!read.success) return []
    const { name, description, inputSchema } = read.output
    return [{ name, description: description.slice(0, DESCRIPTION_MAX), inputSchema }]
  })
}

/** Der Zeiger auf die nächste Seite von `tools/list`, falls die Antwort einen gültigen trägt. */
export function nextCursorOf(raw: unknown): string | undefined {
  const next = isRecord(raw) ? raw['nextCursor'] : undefined
  return typeof next === 'string' ? next : undefined
}

const content = v.variant('type', [
  v.object({ type: v.literal('text'), text: v.string() }),
  v.object({ type: v.picklist(['image', 'audio']), mimeType: v.string() }),
  v.object({ type: v.literal('resource'), resource: v.object({ uri: v.string(), text: v.optional(v.string()) }) }),
  v.object({ type: v.literal('resource_link'), uri: v.string() })
])

const callReply = v.object({
  content: v.optional(v.array(v.unknown()), []),
  structuredContent: v.optional(v.unknown()),
  isError: v.optional(v.boolean())
})

function partText(item: unknown): string {
  const read = v.safeParse(content, item)
  if (!read.success) return isRecord(item) && typeof item['type'] === 'string' ? `[${item['type']}]` : ''
  const part = read.output
  if (part.type === 'text') return part.text
  if (part.type === 'resource') return part.resource.text ?? `[resource: ${part.resource.uri}]`
  if (part.type === 'resource_link') return `[link: ${part.uri}]`
  return `[${part.type}: ${part.mimeType}]`
}

const capped = (text: string) => (text.length > MCP_TEXT_MAX ? `${text.slice(0, MCP_TEXT_MAX)}\n[truncated]` : text)

/** Text einer Antwort von `tools/call`; ohne Inhalt der strukturierte Teil als JSON. Ungültig: `invalid-reply`. */
export function callResultOf(raw: unknown): McpCallResult {
  const read = v.safeParse(callReply, raw)
  if (!read.success) return { reason: 'invalid-reply' }
  const { structuredContent, isError } = read.output
  const parts = read.output.content.map(partText).filter(Boolean)
  const text = parts.length ? parts.join('\n') : JSON.stringify(structuredContent ?? {})
  return isError ? { text: capped(text), failed: true } : { text: capped(text) }
}
