import { createHash } from 'node:crypto'
import * as v from 'valibot'
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/sdk/types.js'
import { inventoryName } from '../../../shared/sessions/native-inventory'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import { asObject, isRecord } from '../../../shared/util/as-object'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { Catalog, ToolInvocation, ExtensionFailure } from '../../ports/native-extensions'
import type { Wire } from './wire'

const init = v.object({ protocolVersion: v.string(), capabilities: v.object({ tools: v.object({}) }) })
const definition = v.object({
  name: inventoryName,
  description: v.optional(v.string(), ''),
  inputSchema: v.object({
    type: v.literal('object'),
    properties: v.optional(v.record(v.string(), v.unknown()), {}),
    required: v.optional(v.array(v.string()), [])
  })
})
const list = v.object({ tools: v.array(v.unknown()), nextCursor: v.optional(v.string()) })
const output = v.object({ content: v.array(v.unknown()), isError: v.optional(v.boolean(), false) })
const bad = { reason: 'invalid-result' } as const
const secret =
  /(?:bearer\s+\S+|(?:sk-|github_pat_|gh[pousr]_|xox[baprs]-)[\w-]{8,}|(?:api[_-]?key|token|password|secret|authorization)["']?\s*[:=]\s*["']?[^\s,;]+)/i
function safeText(value: string) {
  const plain = stripVTControlCharacters(value).replace(/[\p{Cf}]/gu, '')
  return secret.test(plain) ? '' : plain
}
// Aus fremden Schemas werden nur Feldnamen, Typen und Pflichtfelder übernommen.
// Weder Vorgabewerte noch fremder Schema-Code werden ausgewertet.
function properties(schema: v.InferOutput<typeof definition>['inputSchema']) {
  const result = Object.entries(schema.properties).flatMap(([name, value]) => {
    if (!v.is(inventoryName, name)) return []
    const type = asObject(value)['type']
    return [
      name +
        (schema.required.includes(name) ? '*' : '') +
        (typeof type === 'string' && /^[a-z]{1,16}$/.test(type) ? ' · ' + type : '')
    ]
  })
  return result.join('\n').slice(0, 4096)
}
function catalog(value: unknown): Catalog | ExtensionFailure {
  const result = v.safeParse(list, value)
  if (!result.success) return bad
  const { tools, nextCursor } = result.output
  const names = new Set<string>()
  const rows: Catalog['tools'] = []
  for (const raw of tools.slice(0, 64)) {
    const parsed = v.safeParse(definition, raw)
    if (!parsed.success) continue
    const { name, description, inputSchema } = parsed.output
    if (names.has(name)) return bad
    names.add(name)
    rows.push({ name, description: safeText(description).slice(0, 500), input: properties(inputSchema) })
  }
  return {
    tools: rows,
    digest: createHash('sha256').update(JSON.stringify(tools)).digest('hex'),
    partial: !!nextCursor || rows.length !== tools.length
  }
}
function display(value: unknown) {
  const result = v.safeParse(output, value)
  if (!result.success) return bad
  const { content, isError } = result.output
  const lines = content.flatMap((item) => {
    const row = asObject(item)
    if (row['type'] !== 'text' || typeof row['text'] !== 'string') return []
    const text = safeText(row['text'])
    return text ? [text] : []
  })
  const text = lines.join('\n')
  return {
    text: text.slice(0, 16000),
    failed: isError,
    partial: content.length !== lines.length || text.length > 16000
  }
}

export async function exchange(
  wire: Wire,
  allowed: () => boolean,
  call?: ToolInvocation,
  unchanged?: () => Promise<boolean>
) {
  const result = await wire.exchange(1, 'initialize', {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'Minimap', version: '1' }
  })
  const read = v.safeParse(init, result)
  if (!read.success) return bad
  const version = read.output.protocolVersion
  if (!SUPPORTED_PROTOCOL_VERSIONS.includes(version)) return { reason: 'unsupported' } as const
  if (!(await wire.exchange(null, 'notifications/initialized', undefined, version))) return bad
  if (!allowed()) return { reason: 'denied' } as const
  const found = catalog(await wire.exchange(2, 'tools/list', {}, version))
  if (!call || 'reason' in found) return found
  if (found.digest !== call.digest || !found.tools.some((row) => row.name === call.name))
    return { reason: 'changed' } as const
  const args = parsedJson(call.json)
  if (!isRecord(args)) return { reason: 'invalid' } as const
  if (unchanged && !(await unchanged())) return { reason: 'changed' } as const
  if (!allowed()) return { reason: 'denied' } as const
  const value = await wire.exchange(3, 'tools/call', { name: call.name, arguments: args }, version)
  if (!value) return { reason: 'unconfirmed' } as const
  return display(value)
}
