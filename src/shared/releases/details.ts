/**
 * Was die Seite eines Releases an Name, Zieldatum, Status und Freigabekriterien ändert (D4, D8, D13, D23): welche
 * Eingaben gelten, was von ihnen nach einem neuen Stand der Datei bleibt und welche Änderung daraus wird. Rein.
 */
import { writable, type ReleaseChange, type ReleaseFile } from './change'
import { rebasedCriteria, sameCriteria, type CriteriaEdit } from './criteria'
import { isOpenRelease, type Release, type ReleaseStatus } from './model'

/** Die Eingaben, die vom gelesenen Stand abweichen; ein leeres Feld ist `''`. */
export interface ReleaseEdit {
  readonly name?: string
  readonly plannedReleaseDate?: string
  readonly status?: ReleaseStatus
  readonly criteria?: CriteriaEdit
}

/**
 * Die Status, die es auf der Seite zur Wahl gibt. „Veröffentlicht“ setzt nur „Veröffentlichen …“ (D9); ein abgesagtes
 * Release geht zurück auf geplant (D13), ein veröffentlichtes ist fest.
 */
export function statusChoices({ status }: Pick<Release, 'status'>): readonly ReleaseStatus[] {
  if (status === 'released') return []
  return status === 'cancelled' ? ['planned', 'cancelled'] : ['planned', 'in-progress', 'cancelled']
}

/** Die Eingaben samt `step`; eine, die wieder zeichengenau wie gelesen dasteht, fällt weg. */
export function withEdit(edit: ReleaseEdit, step: ReleaseEdit, release: Release): ReleaseEdit {
  const { name, plannedReleaseDate, status, criteria } = { ...edit, ...step }
  return {
    ...(name !== undefined && name !== (release.name ?? '') && { name }),
    ...(plannedReleaseDate !== undefined &&
      plannedReleaseDate !== (release.plannedReleaseDate ?? '') && { plannedReleaseDate }),
    ...(status !== undefined && status !== release.status && { status }),
    ...(criteria && !sameCriteria(criteria.to, release.criteria) && { criteria })
  }
}

/**
 * Was von den Eingaben gegen einen neuen Stand gilt: Was er schon enthält oder nicht mehr erlaubt, fällt weg (D8).
 * Leerzeichen am Rand des Namens zählen beim Vergleich nicht, bleiben aber stehen: Es könnte gerade jemand tippen.
 */
export function settledEdit(edit: ReleaseEdit, release: Release): ReleaseEdit {
  const { name, plannedReleaseDate, status, criteria } = edit
  const open = isOpenRelease(release)
  return withEdit(
    {},
    {
      ...(open && name !== undefined && name.trim() !== (release.name ?? '') && { name }),
      ...(open && plannedReleaseDate !== undefined && { plannedReleaseDate }),
      ...(status && statusChoices(release).includes(status) && { status }),
      ...(open && criteria && { criteria: { from: release.criteria, to: rebasedCriteria(criteria, release.criteria) } })
    },
    release
  )
}

/** Die Änderung an der Datei mit genau den abweichenden Feldern; ohne eines `undefined`. */
export function detailChange(file: ReleaseFile | undefined, edit: ReleaseEdit): ReleaseChange | undefined {
  const found = writable(file)
  if (!found) return undefined
  const { fileName, hash, release } = found
  const { name, plannedReleaseDate, status, criteria } = settledEdit(edit, release)
  const fields = {
    ...(name !== undefined && { name: name.trim() || null }),
    ...(plannedReleaseDate !== undefined && { plannedReleaseDate: plannedReleaseDate || null }),
    ...(status && { status }),
    ...(criteria && { criteria: [...criteria.to] })
  }
  return Object.keys(fields).length ? { fileName, hash, fields } : undefined
}
