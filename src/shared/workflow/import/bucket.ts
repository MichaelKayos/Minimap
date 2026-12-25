/**
 * Das Feature „Ohne Feature“ für Tickets ohne Feature (Spec anforderungen-importieren, releases/09 D26): woran man es
 * in `spec.md` erkennt und wie ein neuer Ordner heißt. Import, „Neues Ticket …“ im Release und Board nutzen dasselbe.
 */
import { folderSlug } from '../new-markdown'

/** Das Feld in `spec.md`, das das Feature „Ohne Feature“ kennzeichnet, in jeder Sprache der App. */
export const IMPORTED_BUCKET = 'imported_bucket'

/** Der Wert von `imported_bucket` am Feature „Ohne Feature“. */
export const WITHOUT_FEATURE_BUCKET = 'without-feature'

const MAX_FOLDER = 40

/** Ein Ordnername aus dem Titel, der noch frei ist, mit `-2`, `-3` … dahinter. `used`: die vergebenen, klein geschrieben. */
export function freeFolder(title: string, used: ReadonlySet<string>): string {
  const base = folderSlug(title, MAX_FOLDER) || 'feature'
  let folder = base
  for (let suffix = 2; used.has(folder); suffix++) {
    const end = `-${suffix}`
    folder = `${base.slice(0, MAX_FOLDER - end.length).replace(/-+$/, '')}${end}`
  }
  return folder
}
