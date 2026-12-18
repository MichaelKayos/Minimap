/**
 * Das Zustelljournal der Aufträge, lokal in den App-Daten je Umgebung (S5, N5,
 * Spike 07 §1): `studio-handoffs.json` mit `{ <Umgebung>: { <Auftrags-ID>: Eintrag } }`.
 * Zustellstand, Session und Lauf stehen nur hier, nie in der Auftragsdatei.
 * Gelesen mit Valibot; ungültige Einträge fallen weg.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { HandoffRecord } from '../../shared/studio/handoff'
import { handoffRecordSchema } from '../../shared/studio/handoff-schema'
import { isRecord } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'

/** So viele Aufträge je Umgebung merkt sich die App höchstens; ältere fallen weg. */
const MAX_HANDOFFS = 500

function readRecords(value: unknown): HandoffRecord[] {
  if (!isRecord(value)) return []
  const out: HandoffRecord[] = []
  for (const [id, entry] of Object.entries(value)) {
    const parsed = v.safeParse(handoffRecordSchema, entry)
    if (parsed.success && parsed.output.id === id) out.push(parsed.output)
  }
  return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
}

export interface HandoffJournal {
  /** Die Einträge einer Umgebung, der jüngste zuerst; ohne lesbare Datei keine. */
  of(environment: AbsolutePath): HandoffRecord[]
  /** Legt einen Eintrag an oder ersetzt ihn. `failed`: Die Datei ließ sich nicht schreiben. */
  put(environment: AbsolutePath, record: HandoffRecord): { ok: true } | Refused<'failed'>
  /**
   * Ändert einen Eintrag am Stand der Datei, nicht an einem gelesenen; ohne
   * Eintrag nichts (design-studio/18). Behält `updatedAt` und damit die Reihenfolge.
   */
  patch(environment: AbsolutePath, id: string, change: (record: HandoffRecord) => HandoffRecord): void
}

export function createHandoffJournal(appData: AppData): HandoffJournal {
  function of(environment: AbsolutePath): HandoffRecord[] {
    try {
      const all = appData.read(APP_FILES.studioHandoffs)
      return readRecords(isRecord(all) ? all[environment] : undefined)
    } catch {
      return []
    }
  }

  function put(environment: AbsolutePath, record: HandoffRecord): { ok: true } | Refused<'failed'> {
    try {
      appData.update(APP_FILES.studioHandoffs, (current) => {
        const all = isRecord(current) ? current : {}
        const kept = readRecords(all[environment]).filter(({ id }) => id !== record.id)
        const own = Object.fromEntries([record, ...kept].slice(0, MAX_HANDOFFS).map((entry) => [entry.id, entry]))
        return { ...all, [environment]: own }
      })
      return { ok: true }
    } catch {
      return { reason: 'failed' }
    }
  }

  function patch(environment: AbsolutePath, id: string, change: (record: HandoffRecord) => HandoffRecord): void {
    appData.update(APP_FILES.studioHandoffs, (current) => {
      const all = isRecord(current) ? current : {}
      const records = readRecords(all[environment])
      if (!records.some((record) => record.id === id)) return undefined
      const own = Object.fromEntries(
        records.map((record) => [record.id, record.id === id ? { ...change(record), id } : record])
      )
      return { ...all, [environment]: own }
    })
  }

  return { of, put, patch }
}
