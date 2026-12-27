import type { AbsolutePath } from './brands'
import * as v from 'valibot'

// Die Erweiterung liefert nur technische Kennungen. Die Identität ergänzt der Host.
const identifier = v.pipe(v.string(), v.maxLength(64), v.regex(/^[a-z][a-z0-9-]*$/))
export const pluginSourceSchema = v.strictObject({
  owner: identifier,
  name: identifier,
  kind: v.picklist(['observers', 'polling', 'timers', 'subscriptions']),
  interval: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})
type PluginSource = v.InferOutput<typeof pluginSourceSchema>
export type ObserveActivity = (
  environment: AbsolutePath,
  source: Omit<PluginSource, 'owner'>
) => ReturnType<TrackActivity> | undefined

// Nur feste Quellenbezeichner verlassen das Inventar. Keine Pfade, Nutzlasten oder Rückrufe.
export const registrationSources = {
  boardSnapshot: { kind: 'observers', owner: 'projectMap' },
  sessionList: { kind: 'observers', owner: 'projectMap' },
  nativeSessions: { kind: 'observers', owner: 'projectMap' },
  worktreeViews: { kind: 'observers', owner: 'projectMap' },
  ticketCreated: { kind: 'subscriptions', owner: 'projectMap' },
  projectChanges: { kind: 'subscriptions', owner: 'projectMap' },
  projectRefresh: { kind: 'timers', owner: 'projectMap' },
  workflowTick: { kind: 'polling', owner: 'workflowMonitor' },
  inventoryRefresh: { kind: 'reactive', owner: 'studio' },
  evidenceReset: { kind: 'reactive', owner: 'studio' }
} as const

export type RegistrationSource = keyof typeof registrationSources
interface Registration {
  id: number
  source: RegistrationSource | PluginSource
  started: number
  last?: number
  ended?: number
  deliveries: number
}

export type TrackActivity = ReturnType<typeof createActivityLedger>['start']

/** Ein Protokoll je Host bzw. Fenster. Der Ordner dient nur zur Auswahl, nie als Ausgabefeld. */
export function createActivityLedger() {
  let next = 0
  const rows = new Map<Registration, string>()
  const recent: Registration[] = []
  return {
    start(environment: string, source: RegistrationSource | PluginSource) {
      const row: Registration = { id: ++next, source, started: Date.now(), deliveries: 0 }
      rows.set(row, environment)
      return {
        notify() {
          if (row.ended !== undefined) return
          row.last = Date.now()
          row.deliveries++
        },
        dispose() {
          if (row.ended !== undefined) return
          row.ended = Date.now()
          recent.push(row)
          if (recent.length > 256) rows.delete(recent.shift()!)
        }
      }
    },
    read(environment: string) {
      const selected: Registration[] = []
      for (const [row, root] of rows) if (root === environment) selected.push(structuredClone(row))
      return selected
    },
    clear() {
      rows.clear()
      recent.length = 0
    }
  }
}
