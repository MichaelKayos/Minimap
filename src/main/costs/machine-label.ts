/**
 * Bezeichnung und Kennung dieses Rechners für die Momentaufnahme fürs Team (kosten/09), lokal in
 * `machine-label.json` (App-Daten, mit der `version` des Ports): `{ "label": "<Bezeichnung>", "machineId": "<Kennung>" }`.
 * Die Bezeichnung ist vorgegeben der Hostname (`defaultMachineLabel`), der Nutzer kann sie neben „Für das Team
 * speichern“ ändern. Die Kennung entsteht einmal zufällig und bleibt; an ihr erkennt „Für das Team speichern“ die
 * eigene Datei, auch nach einer neuen Bezeichnung oder einem neuen Hostname. Ein ungültiges Feld fällt auf die
 * Vorgabe zurück und wird geschrieben; ist die Datei nicht lesbar oder von einer neueren Fassung, gilt die Vorgabe
 * bis zum nächsten Start, ohne zu schreiben.
 *
 * Dieselbe Kennung steht im Anspruch auf einen Pull Request (workflows/85), dort nur gespeichert (`identity`).
 */
import { cleanMachineLabel, defaultMachineLabel, type MachineLabel } from '../../shared/costs/team-snapshot'
import type { CostProfile } from '../ports/cost-profile'
import type { Logger } from '../ports/logger'

interface MachineLabelParts {
  machineStore: Pick<CostProfile, 'machine' | 'saveMachine'>
  /** Der Hostname (`HostPlatform.machineName`); wirft er, gilt der Ersatzname. */
  hostname(): string
  /** Eine neue zufällige Kennung. */
  newId(): string
  log: Pick<Logger, 'error'>
}

/** `invalid`: leer oder zu lang; `io`: Schreiben scheiterte. */
type RenameResult = { kind: 'saved'; label: string } | { kind: 'failed'; reason: 'invalid' | 'io' }

export function createMachineLabels({ machineStore, hostname, newId, log }: MachineLabelParts) {
  let known: MachineLabel | undefined

  function fallbackLabel(): string {
    try {
      return defaultMachineLabel(hostname())
    } catch (error) {
      log.error('Kosten: Rechnername lesen', error)
      return defaultMachineLabel('')
    }
  }

  function write(next: MachineLabel): boolean {
    const saved = machineStore.saveMachine(next)
    if (!saved) log.error('Kosten: Bezeichnung des Rechners speichern', 'io')
    return saved
  }
  function read(): MachineLabel {
    const stored = machineStore.machine()
    const { label, machineId } = stored.ok ? stored.value : {}
    const next = { label: label ?? fallbackLabel(), machineId: machineId ?? newId() }
    if (stored.ok && (label === undefined || !machineId)) write(next)
    return next
  }

  /** Bezeichnung und Kennung; beim ersten Mal gelesen und, wenn nötig, angelegt. */
  function current(): MachineLabel {
    known ??= read()
    return known
  }

  return {
    current,
    /** Bezeichnung und Kennung, wie sie gespeichert sind; ohne gespeicherte Kennung nichts: Nach einem Start wäre es eine andere. */
    identity(): MachineLabel | undefined {
      const { label } = current()
      const stored = machineStore.machine()
      const saved = stored.ok ? stored.value : {}
      return saved.machineId ? { label: saved.label ?? label, machineId: saved.machineId } : undefined
    },
    /** Eine neue Bezeichnung; die Kennung bleibt. */
    rename(text: string): RenameResult {
      const label = cleanMachineLabel(text)
      if (label === undefined) return { kind: 'failed', reason: 'invalid' }
      const next = { ...current(), label }
      if (!write(next)) return { kind: 'failed', reason: 'io' }
      known = next
      return { kind: 'saved', label }
    }
  }
}

export type MachineLabels = ReturnType<typeof createMachineLabels>
