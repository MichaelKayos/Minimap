import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { assignment, type Assignment } from '../../../shared/workflow/assignment'
import { asObject, isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { writeFailure } from '../../ports/stored-content'

const file = APP_FILES.assignments
const keyOf = (environment: AbsolutePath, path: string) => JSON.stringify([environment, path])
const RETENTION_MS = 183 * 86_400_000
/** Die Datei wird bei jedem Lesen ganz geparst: Über dieser Größe fallen die ältesten Aufträge weg. */
const MAX_BYTES = 32_000_000

function startedAt(value: unknown) {
  return isRecord(value) && typeof value['startedAt'] === 'number' ? value['startedAt'] : undefined
}

/** Entfernt alte Aufträge und hält die Datei klein. Der neue Auftrag bleibt immer; Unbekanntes bleibt unberührt. */
export function prunedAssignments(entries: Record<string, unknown>, keep: string, now: number) {
  const dated = Object.entries(entries)
    .flatMap(([key, value]) => {
      const at = startedAt(value)
      return at === undefined || key === keep ? [] : [{ key, at, size: JSON.stringify(value).length }]
    })
    .sort((a, b) => b.at - a.at)
  const next = { ...entries }
  let total = JSON.stringify(entries[keep] ?? null).length
  for (const item of dated) {
    if (item.at >= now - RETENTION_MS && total + item.size <= MAX_BYTES) total += item.size
    else delete next[item.key]
  }
  return next
}

export function jsonAssignments(data: AppData) {
  function read(environment: AbsolutePath, path: string) {
    const stored = data.read(file)
    if (!stored.ok) return null
    const found = v.safeParse(assignment, stored.value?.[keyOf(environment, path)])
    return found.success && found.output.path === path ? found.output : null
  }

  function capture(environment: AbsolutePath, original: Assignment) {
    const key = keyOf(environment, original.path)
    const written = data.update(
      file,
      (current) => {
        const entries = asObject(current)
        if (Object.hasOwn(entries, key)) return undefined
        return prunedAssignments({ ...entries, [key]: original }, key, original.startedAt)
      },
      { onCorrupt: 'preserve' }
    )
    return !writeFailure(written) && !!read(environment, original.path)
  }
  return { assignment: read, capture }
}
