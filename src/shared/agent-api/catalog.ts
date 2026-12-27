/**
 * Der Katalog der Agenten-API (agenten-zugriff/14, 24, ADR 0034, ADR 0047): die Operationen des Kerns
 * (`./kernel-operations.ts`), dann die der Kern-Erweiterungen in der Folge von `corePluginsWithContract` (`operations`
 * in `definePlugin` oder, wenn ihre Schemas den Einstieg der Oberfläche belasten, in `<id>/contract.ts`), wie der Ereigniskatalog (ADR 0033). Das Werkzeug des MCP-Servers `minimap` (`./mcp-face.ts`), der
 * Befehl der CLI, die Exitcodes und die Gründe der Überwachung entstehen daraus.
 *
 * Er ist vollständig, gleich ob eine Erweiterung gerade an ist. Was ein Aufrufer sieht und rufen kann, sagt zur
 * Laufzeit das Tor (`src/main/agent-api/gate.ts`). Neue Operation: `docs/howto/neue-operation-der-agenten-api.md`.
 */
import { corePluginsWithContract } from '../plugins/contracts'
import type { Plugin } from '../plugins/define'
import type { AgentOperation, OperationCatalog } from './define-operation'
import { KERNEL_OPERATIONS } from './kernel-operations'

/** Die Operationen der Kern-Erweiterungen, in ihrer Folge. */
export const operationsOf = (plugins: readonly Pick<Plugin, 'operations'>[]): AgentOperation[] =>
  plugins.flatMap(({ operations }): readonly AgentOperation[] => operations ?? [])

/**
 * Vereinigt Kern und Erweiterungen. Eine doppelte Kennung oder ein Grund mit zwei Klassen ist ein Programmierfehler
 * und wirft beim Laden, wie ein doppelter Name im Register (`plugin-duplicate`).
 */
export function unitedOperations(
  kernel: OperationCatalog,
  plugins: readonly Pick<Plugin, 'operations'>[]
): OperationCatalog {
  const all = [...kernel, ...operationsOf(plugins)]
  const ids = new Set<string>()
  const classes = new Map<string, string>()
  for (const { id, reasons } of all) {
    if (ids.has(id)) throw new Error(`plugin-duplicate:operation:${id}`)
    ids.add(id)
    for (const [reason, kind] of Object.entries(reasons)) {
      if ((classes.get(reason) ?? kind) !== kind) throw new Error(`operation-reason-class:${reason}`)
      classes.set(reason, kind)
    }
  }
  return all
}

/** Alle Operationen; die Reihenfolge ist die von `tools/list`. */
export const AGENT_OPERATIONS: OperationCatalog = unitedOperations(KERNEL_OPERATIONS, corePluginsWithContract)
