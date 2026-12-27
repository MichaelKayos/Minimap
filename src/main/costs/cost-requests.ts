/**
 * Was die Anfragen der Ansicht „Kosten“ tun (kosten/06, 07, 08, 09); die Route reicht nur durch.
 *
 * Die Ansicht (`CostView`) entsteht mit der ersten Anfrage, die sie braucht: Ohne Seite „Kosten“ hört niemand auf
 * Session-Liste und Board. Gebaut wird sie samt ihren Anmeldungen im Zusammenbau (`costViewOf` in
 * `src/main/ipc/routes/cost-requests-parts.ts`); der Abbau meldet ab. „Preise konfigurieren“ (kosten/08) liest und schreibt die
 * Preise; nach dem Schreiben lesen alle Fenster mit Abo nach. „Für das Team speichern“ (kosten/09) schreibt die
 * Momentaufnahme dieses Rechners nach `.minimap/usage/<Bezeichnung>.json`; die Ansicht beobachtet den Ordner, solange
 * ein Fenster das Abo hat. Die Bezeichnung liest und ändert `machineLabel` und `renameMachine` (`machine-label.ts`). „CSV exportieren“ steht in `csv-export.ts`.
 */
import type { AbsolutePath } from '../../shared/brands'
import { dayReader } from '../../shared/claude-data/usage-sums'
import { ownPricesOf } from '../../shared/costs/cost-data'
import type { PriceEdit } from '../../shared/costs/price-edit'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { CostParts, CostView } from './cost-view'
import { createCsvExport } from './csv-export'
import type { MachineLabels } from './machine-label'

interface CostRequestParts {
  costs: Pick<CostParts, 'prices'>
  /** Bezeichnung dieses Rechners für „Für das Team speichern“ (kosten/09). */
  machine: Pick<MachineLabels, 'current' | 'rename'>
  /** Baut die Ansicht mit ihren Anmeldungen bei Session-Liste und Board; gerufen höchstens einmal. */
  view(): CostView & Disposable
  dialog: Pick<DialogHost, 'chooseSaveFile' | 'writeChosenFile'>
  log: Pick<Logger, 'error'>
}

/** Heute als `JJJJ-MM-TT` in der Zeitzone des Rechners. */
const localToday = (): string => dayReader(Intl.DateTimeFormat().resolvedOptions().timeZone)(new Date().toISOString())

export function createCostRequests(parts: CostRequestParts) {
  let view: (CostView & Disposable) | undefined
  const viewOf = () => (view ??= parts.view())
  const exportCsv = createCsvExport({ dialog: parts.dialog, log: parts.log, today: localToday })
  return {
    watch: (page: WindowConnection) => viewOf().watch(page),
    unwatch: (page: WindowConnection) => view?.unwatch(page),
    snapshot: (environment: AbsolutePath) => viewOf().read(environment),
    prices: () => ownPricesOf(parts.costs.prices.current()),
    setPrices(edit: PriceEdit) {
      const written = parts.costs.prices.write(edit)
      if (written.kind === 'saved') view?.touchAll()
      return written
    },
    saveTeamSnapshot: (page: WindowConnection) => viewOf().saveTeam(page),
    machineLabel: () => ({ label: parts.machine.current().label }),
    renameMachine: (label: string) => parts.machine.rename(label),
    exportCsv,
    dispose: () => view?.dispose()
  }
}

export type CostRequests = ReturnType<typeof createCostRequests>
