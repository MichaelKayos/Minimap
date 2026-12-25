import { revisionAllowed } from '../../../shared/git/explore'

const heads = 'refs/heads/'
const remotes = 'refs/remotes/'
const tags = 'refs/tags/'
const origin = remotes + 'origin/'

/** Eine Auswahl behält stets den vollen Namen. Die Kurzform dient nur der Anzeige. */
export function referenceCatalog(text: string) {
  const names = [...new Set(text.split(/\r?\n/).filter((name) => name.startsWith('refs/') && revisionAllowed(name)))]
  const group = (prefix: string) =>
    names.filter((ref) => ref.startsWith(prefix)).map((ref) => ({ ref, label: ref.slice(prefix.length) }))
  return { names, local: group(heads), remote: group(remotes), tags: group(tags) }
}
export type ReferenceCatalog = ReturnType<typeof referenceCatalog>

/** Nur lokale und origin-Branches haben eine eindeutige Entsprechung in der PR-Liste dieses Projekts. */
export function requestBranch(ref: string, checkedOut: string | null) {
  if (ref === 'HEAD') return checkedOut
  if (ref.startsWith(heads)) return ref.slice(heads.length)
  if (ref.startsWith(origin)) return ref.slice(origin.length)
  return null
}

export function referenceLabel(ref: string) {
  for (const prefix of [heads, remotes, tags]) if (ref.startsWith(prefix)) return ref.slice(prefix.length)
  return ref
}
