// Für den Treiber (`host.interactions`, agent-driven-interactions/03): ein eigener Browser-Host mit der
// Policy der Interaktionsseiten, abgelegt unter `globalThis.__minimapInteractionGuests`, mit den
// Vorschlägen, die seine Gäste melden, und der Partition je Instanz: Die Partitionen kommen aus einem
// Vorrat (`interaction:p<n>`), der Treiber findet einen Gast darum über die Partition seiner Instanz.
import { electronBrowserHost } from '../../../src/main/adapters/electron/browser-host'
import { createDenyProxy } from '../../../src/main/adapters/electron/guest-proxy'
import { createInteractionPolicy } from '../../../src/main/adapters/electron/interaction-policy'
import { packageFiles } from '../../../src/main/adapters/node-files/interaction-packages'

export function exposeInteractionGuests(): void {
  const proposals: unknown[] = []
  /** Die Partition je Instanz, zuletzt vergeben; nach dem Schließen darf eine andere Instanz sie bekommen. */
  const partitions = new Map<string, string>()
  /** Der Checkpoint je Instanz, den ihr SDK beim Laden zurückgibt (Ticket 09); setzt der Treiber. */
  const restored = new Map<string, unknown>()
  const policy = createInteractionPolicy({
    files: packageFiles,
    proxy: createDenyProxy(),
    proposals: (instance, proposal) => void proposals.push({ instance, proposal }),
    restored: (instance) => restored.get(instance) as never
  })
  const partitionOf = policy.partitionOf.bind(policy)
  policy.partitionOf = (owner, address) => {
    const partition = partitionOf(owner, address)
    if (address.kind === 'file' && address.isolation) partitions.set(address.isolation, partition)
    return partition
  }
  const host = electronBrowserHost({ log: { error: (operation, error) => console.error(operation, error) }, policy })
  ;(globalThis as { __minimapInteractionGuests?: unknown }).__minimapInteractionGuests = {
    host,
    proposals,
    partitionOf: (instance: string) => partitions.get(instance),
    restored
  }
}
