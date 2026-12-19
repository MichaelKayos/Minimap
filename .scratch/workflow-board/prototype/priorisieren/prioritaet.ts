/**
 * Der Zustand des Entwurfs: Priorität und Autopilot-Markierung, wie sie nach dem Schreiben in `workflow.json` und den
 * `spec.md` stünden. Jede Änderung geht als Schreibzugriff ins Protokoll des Panels (Kanäle sind Vorschläge für die
 * Tickets 60 und always-on-agents/20) und als neuer Stand an die echten Stores (`publish`), damit die Seitenleiste folgt.
 */
import { reactive } from 'vue'
import type { WriteEntry } from '@clickdummy/write-log'
import type { EpicCard } from '@src/shared/workflow/backlog'
import type { Feature } from '@src/shared/workflow/model'
import { publish, type Dataset } from './daten'
import { emptyPriority, ordered, type Priority } from './reihenfolge'

export const priority = reactive<Priority>(emptyPriority())
export const autopilot = reactive(new Set<string>())

let record: (entry: WriteEntry) => void = () => {}

export function init(data: Dataset, log: (entry: WriteEntry) => void): void {
  Object.assign(priority, emptyPriority(), { epics: data.epics.map(({ id }) => id) })
  autopilot.clear()
  for (const id of data.autopilot) autopilot.add(id)
  record = log
}

/** Die Features einer Liste in der Reihenfolge der Priorität; `epic` leer für die ohne Epic. */
export function featuresOf(features: readonly Feature[], epic: string): Feature[] {
  return ordered(
    features.filter((feature) => feature.epic === epic),
    epic ? (priority.features[epic] ?? []) : priority.loose
  )
}

/** Alle Features in der Reihenfolge des Backlogs: Epics, darin ihre Features, dann die ohne Epic. */
function flat(features: readonly Feature[], cards: readonly Pick<EpicCard, 'id'>[]): Feature[] {
  return [...cards.flatMap((card) => featuresOf(features, card.id)), ...featuresOf(features, '')]
}

/** Eine neue Reihenfolge der Epics; schreibt die Liste `epics`. */
export function setEpicOrder(next: string[], features: readonly Feature[], cards: readonly EpicCard[]): void {
  priority.epics = next
  record({ channel: 'workflow.save-config', payload: { list: 'epics', order: next } })
  publish(flat(features, ordered(cards, next)), next)
}

/** Eine neue Reihenfolge der Features eines Epics (`epic`) oder ohne Epic (leer); schreibt genau diese Liste. */
export function setFeatureOrder(epic: string, next: string[], features: readonly Feature[], cards: readonly EpicCard[]): void {
  if (epic) priority.features = { ...priority.features, [epic]: next }
  else priority.loose = next
  record({
    channel: 'workflow.save-config',
    payload: { list: epic ? `epics[${epic}].features` : 'looseFeatures', order: next }
  })
  publish(flat(features, ordered(cards, priority.epics)), priority.epics)
}

/** Setzt oder entfernt `autopilot: true` in der `spec.md` der Features. */
export function setAutopilot(ids: readonly string[], on: boolean): void {
  for (const id of ids) {
    if (on) autopilot.add(id)
    else autopilot.delete(id)
  }
  record({ channel: 'workflow.write-spec', payload: { features: ids, autopilot: on } })
}

let synced = false

/** Einmal nach dem ersten Stand: Die App läse die Features schon in der Reihenfolge der Priorität (Seitenleiste). */
export function syncOnce(features: readonly Feature[]): void {
  if (synced) return
  synced = true
  const known = new Set(priority.epics)
  const unlisted = [...new Set(features.map(({ epic }) => epic).filter((id) => id && !known.has(id)))].sort()
  publish(flat(features, [...priority.epics, ...unlisted].map((id) => ({ id }))), priority.epics)
}
