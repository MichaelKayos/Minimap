import type { SuggestionIndex } from './markdown-suggestions'
import { documentLink, headingAnchors, headingIds } from './document-link'
import { slug } from '../../../shared/markdown-address'
import { wikiTarget, similarPaths, allowedDocument } from './wiki-links'

export interface LinkResolution {
  address: string
  matches: string[]
  heading: string
  suggestions: string[]
  create?: string | undefined
  alternatives?: string[]
  uncertain?: boolean
}

export function linkKey(link: HTMLElement) {
  return link.dataset['wiki'] ?? '\0' + link.title
}

export function isProblem(result: LinkResolution) {
  return !result.uncertain && (result.matches.length !== 1 || !!result.alternatives)
}

type Exists = (path: string) => Promise<boolean | undefined>

/** Pro Darstellung nur eine Indexabfrage. Ordner und im Index ausgelassene Dateien
 * vor einer Fehlermeldung einzeln prüfen, mit begrenzter Zahl von Nachfragen. */
export function linkResolver(source: string, root: HTMLElement, index: SuggestionIndex, exists: Exists) {
  const paths = index.documents.map((doc) => doc.path)
  const files = new Set([...index.files, ...paths, source])
  const documents = new Map(index.documents.map((doc) => [doc.path, doc.headings]))
  const checked = new Map<string, Promise<boolean | undefined>>()
  const headings = new Map<string, Set<string>>()
  function anchors(path: string) {
    if (!headings.has(path)) {
      const titles = documents.get(path)
      if (path === source) headings.set(path, new Set(headingAnchors(root).values()))
      else if (titles && !index.truncated) headings.set(path, new Set(titles.map(headingIds())))
    }
    return headings.get(path)
  }

  async function relative(address: string): Promise<LinkResolution> {
    const link = documentLink(source, address)
    const heading = link?.target?.heading ?? ''
    const result = { address, heading, matches: [], suggestions: [] }
    if (!link) return result
    const { path } = link
    if (files.has(path)) return { ...result, matches: [path] }
    if (index.truncated) return { ...result, uncertain: true }
    if (!checked.has(path) && checked.size < 64) checked.set(path, exists(path))
    const found = await checked.get(path)
    if (found === undefined) return { ...result, uncertain: true }
    if (found) return { ...result, matches: [path] }
    if (!allowedDocument(path)) return result
    const markdown = /\.(md|markdown)$/i.test(path)
    return {
      ...result,
      suggestions: similarPaths(path, markdown ? paths : index.files),
      create: markdown ? path : undefined
    }
  }

  return async (link: HTMLElement): Promise<LinkResolution> => {
    const address = link.dataset['wiki']
    const result: LinkResolution = address
      ? { address, ...wikiTarget(address, source, paths) }
      : await relative(link.title)
    if (!result.matches.length && index.truncated) return { ...result, uncertain: true }
    if (result.matches.length !== 1 || !result.heading) return result
    const ids = anchors(result.matches[0]!)
    const wanted = slug(result.heading)
    if (!ids || ids.has(wanted)) return result
    const choices = [...ids].filter(Boolean)
    const similar = choices.filter(
      (id) => id.includes(wanted) || wanted.includes(id) || id.slice(0, 3) === wanted.slice(0, 3)
    )
    return { ...result, alternatives: (similar.length ? similar : choices).slice(0, 5) }
  }
}
