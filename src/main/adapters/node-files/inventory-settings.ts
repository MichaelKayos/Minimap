import * as v from 'valibot'
import { parse } from 'smol-toml'
import { inventoryName, type InventoryRecord } from '../../../shared/sessions/native-inventory'
import { stripBom } from '../../../shared/text-shape'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { asObject, isRecord } from '../../../shared/util/as-object'

type Metadata = Pick<InventoryRecord, 'category' | 'name' | 'state'>
const table = v.record(v.string(), v.unknown())
const fields = v.object({
  mcpServers: v.optional(table),
  mcp_servers: v.optional(table),
  enabledPlugins: v.optional(table),
  plugins: v.optional(table),
  autoMemoryEnabled: v.optional(v.boolean()),
  features: v.optional(table),
  memories: v.optional(table)
})
export function parseSettings(text: string, location: InventoryRecord['location']) {
  try {
    const data: unknown = location === 'config.toml' ? parse(stripBom(text)) : parsedJson(text)
    const result = v.safeParse(fields, data)
    if (result.success) return result.output
  } catch {
    return undefined
  }
}
function names(values: Record<string, unknown> | undefined, category: 'plugins' | 'mcp', output: Metadata[]) {
  for (const [name, value] of Object.entries(values ?? {})) {
    if (!v.is(inventoryName, name)) continue
    if (category === 'mcp' && !isRecord(value)) continue
    const settings = asObject(value)
    const disabled = value === false || settings['enabled'] === false || settings['disabled'] === true
    output.push({ category, name, state: disabled ? 'disabled' : 'configured' })
  }
}
// Die Daten selbst verlassen den Adapter nicht. Ein Konfigurationseintrag
// bestätigt weder die Installation noch eine laufende Verbindung.
export function inventorySettings(text: string, location: InventoryRecord['location']) {
  const data = parseSettings(text, location)
  if (!data) return
  const result: Metadata[] = []
  const codex = location === 'config.toml'
  names(codex ? data.mcp_servers : data.mcpServers, 'mcp', result)
  names(codex || location === 'plugins/installed_plugins.json' ? data.plugins : data.enabledPlugins, 'plugins', result)
  const memory = codex ? (data.features?.['memories'] ?? data.memories?.['use_memories']) : data.autoMemoryEnabled
  if (typeof memory === 'boolean')
    result.push({
      category: 'memory',
      name: codex ? 'memories' : 'autoMemoryEnabled',
      state: memory ? 'configured' : 'disabled'
    })
  return result
}
