/**
 * Die Ziele der Verweise eines Imports (Ticket 63): Der Plan hält je Namen die
 * Quelle, auf die ein Wikilink zeigen darf (`planLinkTargets`); erst beim
 * Schreiben stehen die endgültigen Dateien fest (`resolveLinkTargets`), denn die
 * Ticketnummern können sich bis dahin ändern (`renumberTickets`).
 */
import { nameIndex } from './links'
import type { LinkTarget, LinkTargets } from './rewrite-links'
import type { ImportPlan, ImportedPlace } from './plan-model'
import type { Sources } from './plan-sources'
import { importedTicketFile } from './render'

/** Ein Ziel im Plan: die Quelle, sein Titel und, wenn es schon importiert ist, seine Datei. */
export interface PlannedLinkTarget {
  sourcePath: string
  title: string
  place?: { folder: string; file: string }
}

/** Wo ein schon importierter Eintrag liegt, soweit der Bestand es hergibt. */
function earlierPlace(place: ImportedPlace | undefined): PlannedLinkTarget['place'] {
  if (!place) return undefined
  if (place.number === undefined) return { folder: place.folder, file: 'spec.md' }
  return place.file ? { folder: place.folder, file: `issues/${place.file}` } : undefined
}

/**
 * Je Namensschlüssel das Ziel: nur Features und Tickets mit eindeutigem Namen,
 * die neu entstehen oder schon importiert sind und deren Datei bekannt ist.
 * Epics sind keine Dateien; übersprungene und doppelte Namen haben kein Ziel.
 */
export function planLinkTargets(sources: Sources): Map<string, PlannedLinkTarget> {
  const targets = new Map<string, PlannedLinkTarget>()
  for (const [key, same] of nameIndex(sources.entries)) {
    const [entry] = same
    const level = entry && sources.levelOf(entry)
    if (!entry || same.length !== 1 || (level !== 'feature' && level !== 'ticket')) continue
    const target: PlannedLinkTarget = { sourcePath: entry.path, title: sources.title(entry) }
    const place = sources.imported(entry) ? earlierPlace(sources.place(entry)) : undefined
    if (sources.imported(entry) && !place) continue
    targets.set(key, place ? { ...target, place } : target)
  }
  return targets
}

/** Die Ziele mit den Dateien, die der (neu nummerierte) Plan schreibt. */
export function resolveLinkTargets(plan: ImportPlan): LinkTargets {
  const written = new Map<string, Pick<LinkTarget, 'folder' | 'file'>>()
  for (const feature of plan.features) {
    if (!feature.existing && feature.sourcePath)
      written.set(feature.sourcePath, { folder: feature.folder, file: 'spec.md' })
    for (const ticket of feature.tickets) {
      written.set(ticket.sourcePath, { folder: feature.folder, file: `issues/${importedTicketFile(ticket)}` })
    }
  }
  const resolved = new Map<string, LinkTarget>()
  for (const [key, { sourcePath, title, place }] of plan.links) {
    const at = place ?? written.get(sourcePath)
    if (at) resolved.set(key, { title, ...at })
  }
  return resolved
}
