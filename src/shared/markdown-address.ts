import { relativePath } from './workflow/paths'
function localPath(source: string, address: string) {
  if (!address) return relativePath(source)
  if (/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(address) || address.includes('\\')) return undefined
  const parts = source.split('/').slice(0, -1)
  for (const name of address.split('/')) {
    if (name === '' || name === '.') continue
    if (name !== '..') parts.push(name)
    else if (parts.pop() === undefined) return undefined
  }
  return relativePath(parts.join('/'), true)
}

/** Erst das Fragment abtrennen, damit ein kodiertes # zum Dateinamen gehört. */
export function documentLink(
  source: string,
  address: string
): { path: string; target?: { line: number; endLine?: number; heading?: string } } | undefined {
  try {
    const at = address.indexOf('#')
    const path = localPath(source, decodeURIComponent(at < 0 ? address : address.slice(0, at)))
    if (path === undefined) return undefined
    const fragment = at < 0 ? '' : decodeURIComponent(address.slice(at + 1))
    if (!fragment) return { path }
    const range = /^L(\d+)(?:-L?(\d+))?$/i.exec(fragment)
    if (!range) return { path, target: { line: 1, heading: fragment } }
    const line = Number(range[1])
    const endLine = Number(range[2] ?? line)
    if (line < 1 || endLine < line || !Number.isSafeInteger(endLine)) return undefined
    return { path, target: { line, endLine } }
  } catch {
    return undefined
  }
}

export function slug(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .replace(/\s+/g, '-')
}

/** Identische Reihenfolge für Sprungziele und Vorschläge, auch wenn ein Titel selbst auf -1 endet. */
export function headingIds() {
  const used = new Set<string>()
  const counters = new Map<string, number>()
  return (title: string) => {
    const name = slug(title)
    let id = name
    let counter = counters.get(name) ?? 0
    while (used.has(id)) id = name + '-' + ++counter
    counters.set(name, counter)
    used.add(id)
    return id
  }
}

const fold = (value: string) => value.normalize('NFC').toLowerCase()
export const stem = (value: string) => fold(value).replace(/\.(?:md|markdown)$/, '')
export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1)

export function candidate(name: string, source: string) {
  const filename = /\.(md|markdown)$/i.test(name) ? name : name + '.md'
  if (name.includes('\\') || name.startsWith('/')) return undefined
  if (name.includes('/') && !name.startsWith('.')) return relativePath(filename)
  return documentLink(source, encodeURIComponent(filename))?.path
}
