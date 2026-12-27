import type { HandoffJournal } from '../../ports/studio-profile'
/**
 * Das Zustelljournal der Aufträge, lokal in den App-Daten je Umgebung (S5, N5,
 * Spike 07 §1): `studio-handoffs.json` mit `{ <Umgebung>: { <Auftrags-ID>: Eintrag } }`.
 * Zustellstand, Session und Lauf stehen nur hier, nie in der Auftragsdatei.
 * Gelesen mit Valibot; ungültige Einträge fallen weg.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import type { Refused } from '../../../shared/file-problem'
import type { HandoffRecord } from '../../../shared/studio/handoff'
import { handoffRecordSchema } from '../../../shared/studio/handoff-schema'
import { isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { contentOf, writeFailure } from '../../ports/stored-content'

/** So viele Aufträge je Umgebung merkt sich die App höchstens; ältere fallen weg. */
const MAX_HANDOFFS = 500

type Written = { ok: true } | Refused<'failed'>

function readRecords(value: unknown): HandoffRecord[] {
  if (!isRecord(value)) return []
  const out: HandoffRecord[] = []
  for (const [id, entry] of Object.entries(value)) {
    const parsed = v.safeParse(handoffRecordSchema, entry)
    if (parsed.success && parsed.output.id === id) out.push(parsed.output)
  }
  return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
}

export function createHandoffJournal(appData: AppData): HandoffJournal {
  function of(environment: AbsolutePath): HandoffRecord[] {
    return readRecords(contentOf(appData.read(APP_FILES.studioHandoffs))?.[environment])
  }

  function put(environment: AbsolutePath, record: HandoffRecord): Written {
    const written = appData.update(APP_FILES.studioHandoffs, (current) => {
      const all = isRecord(current) ? current : {}
      const kept = readRecords(all[environment]).filter(({ id }) => id !== record.id)
      const own = Object.fromEntries([record, ...kept].slice(0, MAX_HANDOFFS).map((entry) => [entry.id, entry]))
      return { ...all, [environment]: own }
    })
    return writeFailure(written) ? { reason: 'failed' } : { ok: true }
  }

  function patch(environment: AbsolutePath, id: string, change: (record: HandoffRecord) => HandoffRecord): Written {
    const written = appData.update(APP_FILES.studioHandoffs, (current) => {
      const all = isRecord(current) ? current : {}
      const records = readRecords(all[environment])
      if (!records.some((record) => record.id === id)) return undefined
      const own = Object.fromEntries(
        records.map((record) => [record.id, record.id === id ? { ...change(record), id } : record])
      )
      return { ...all, [environment]: own }
    })
    return writeFailure(written) ? { reason: 'failed' } : { ok: true }
  }

  return { of, put, patch }
}
