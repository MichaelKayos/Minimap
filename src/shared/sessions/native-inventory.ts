import * as v from 'valibot'
import { filledEntry } from '../contract/values'
import { isClaudeInstance } from '../accounts/instance'
import { targets } from '../provider-settings'

export const inventoryProvider = v.pipe(
  v.string(),
  v.check((id) => isClaudeInstance(id) || id === targets.chat.instanceId)
)
export type InventoryProvider = v.InferOutput<typeof inventoryProvider>

// An die Oberfläche gelangen nur Bezeichner. Nie Startbefehle, Serveradressen,
// Anweisungstexte, Werte der Umgebung oder absolute Konfigurationspfade.
export const inventoryName = v.pipe(
  v.string(),
  v.maxLength(128),
  v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._@-]*$/),
  v.check(
    (name) => !/(?:^sk[-_]|^gh[pousr]_|^github_pat_|^xox[baprs]-|^eyJ[a-zA-Z0-9_-]*\.|[a-zA-Z0-9_-]{64})/i.test(name)
  )
)
export const location = v.picklist([
  '.mcp.json',
  'settings.json',
  'settings.local.json',
  'managed-settings.json',
  'managed-mcp.json',
  'plugins/installed_plugins.json',
  'config.toml',
  'AGENTS.md',
  'AGENTS.override.md',
  'CLAUDE.md',
  'CLAUDE.local.md',
  'rules',
  'skills',
  'memories'
])
const record = v.strictObject({
  version: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  category: v.picklist(['skills', 'mcp', 'plugins', 'instructions', 'memory']),
  source: v.picklist(['project', 'user', 'managed', 'agents']),
  location,
  name: inventoryName,
  state: v.picklist(['configured', 'disabled', 'found']),
  entry: v.optional(
    v.pipe(
      filledEntry,
      v.check((value) =>
        /^(?:AGENTS(?:\.override)?\.md|CLAUDE(?:\.local)?\.md|\.claude\/(?:CLAUDE\.md|rules\/[a-zA-Z0-9][a-zA-Z0-9._@-]*\.md))$/.test(
          value
        )
      )
    )
  )
})
export type InventoryRecord = v.InferOutput<typeof record>
export const inventory = v.strictObject({
  provider: inventoryProvider,
  records: v.pipe(v.array(record), v.maxLength(256)),
  partial: v.boolean()
})
export type Inventory = v.InferOutput<typeof inventory>
