import { stem, basename, candidate } from '../../../shared/markdown-address'

export function allowedDocument(path: string) {
  return !/(^|\/)(\.git|\.minimap|node_modules)\//i.test(path)
}

export function similarPaths(name: string, paths: readonly string[]) {
  const wanted = stem(basename(name))
  return paths
    .filter((path) => {
      const title = stem(basename(path))
      return title.includes(wanted) || wanted.includes(title) || title.slice(0, 3) === wanted.slice(0, 3)
    })
    .slice(0, 5)
}

/** Ein Pfad ist eindeutig, ein bloßer Dokumentname kann in mehreren Ordnern vorkommen. */
export function wikiTarget(address: string, source: string, paths: readonly string[]) {
  const at = address.indexOf('#')
  const name = (at < 0 ? address : address.slice(0, at)).trim()
  const heading = at < 0 ? '' : address.slice(at + 1).trim()
  if (!name) return { matches: [source], heading, suggestions: [] }
  const create = candidate(name, source)
  if (!create || !allowedDocument(create)) return { matches: [], heading, suggestions: [] }
  const explicit = name.includes('/')
  const key = stem(explicit ? create : name)
  const matches = paths.filter((path) => stem(explicit ? path : basename(path)) === key)
  return { matches, heading, suggestions: matches.length ? [] : similarPaths(name, paths), create }
}
