/**
 * Die Quelle eines Imports im Speicher (Port `MarkdownSource`, workflow-board/60).
 * Ordner und Dateien ergeben sich aus den Pfaden; Pfade mit `/`. Dieselben
 * Ausschlüsse und Grenzen wie der Node-Adapter, geprüft mit
 * `tests/markdown-source/conformance.ts`. `reads` zählt die Aufrufe.
 * `realFolder` gibt den Pfad, wie er ist; `links` lenkt einen Pfad und alles
 * darunter auf ein Ziel um (wie ein Verweis), `null` als Ziel: nicht auflösbar.
 */
import { compareText } from '@src/shared/util/compare'
import { decodeText } from '@src/shared/text-shape'
import { isSourceMarkdown, SKIPPED_SOURCE_FOLDERS } from '@src/shared/workflow/import/source'
import type { MarkdownSource, MarkdownSourceRead } from '@src/main/ports/markdown-source'

export interface MemoryMarkdownSource extends MarkdownSource {
  /** Wie oft gelesen wurde. */
  readonly reads: number
  /** Alle Dateien mit Inhalt, wie am Anfang (der Ersatz schreibt nie). */
  contents(): Record<string, string>
}

const encoder = new TextEncoder()
const bytesOf = (content: string | Uint8Array): Uint8Array =>
  typeof content === 'string' ? encoder.encode(content) : content

/** Der Pfad mit dem ersten passenden Verweis aus `links` aufgelöst. */
function linked(path: string, links: Readonly<Record<string, string | null>>): string | undefined {
  for (const [from, to] of Object.entries(links)) {
    if (path !== from && !path.startsWith(`${from}/`) && !path.startsWith(`${from}\\`)) continue
    return to === null ? undefined : `${to}${path.slice(from.length)}`
  }
  return path
}

/** `tree`: voller Pfad mit `/` → Inhalt, etwa `{ '/quelle/a.md': '…' }`. */
export function memoryMarkdownSource(
  tree: Record<string, string | Uint8Array>,
  links: Readonly<Record<string, string | null>> = {}
): MemoryMarkdownSource {
  let reads = 0
  const paths = Object.keys(tree)
  return {
    get reads() {
      return reads
    },
    contents: () => Object.fromEntries(paths.map((path) => [path, decodeText(bytesOf(tree[path]!)) ?? '<bytes>'])),
    async readMarkdown(folder: string, limits) {
      reads++
      const prefix = `${folder.replace(/\/+$/, '')}/`
      if (Object.hasOwn(tree, folder)) return { reason: 'not-a-folder' }
      const inside = paths.filter((path) => path.startsWith(prefix))
      if (!inside.length) return { reason: 'missing' }
      const found = inside
        .map((path) => ({ key: path, path: path.slice(prefix.length).normalize('NFC') }))
        .filter(({ path }) => {
          const parts = path.split('/')
          return (
            isSourceMarkdown(parts.at(-1)!) && !parts.slice(0, -1).some((part) => SKIPPED_SOURCE_FOLDERS.includes(part))
          )
        })
      if (found.length > limits.maxFiles) return { reason: 'too-many' }
      const read: MarkdownSourceRead = { files: [], skipped: [] }
      let total = 0
      for (const { key, path } of found.sort((a, b) => compareText(a.path, b.path))) {
        const bytes = bytesOf(tree[key]!)
        if (bytes.length > limits.maxFileBytes) {
          read.skipped.push({ path, reason: 'too-large' })
          continue
        }
        const text = decodeText(bytes)
        if (text === undefined) {
          read.skipped.push({ path, reason: 'not-text' })
          continue
        }
        total += bytes.length
        if (total > limits.maxTotalBytes) return { reason: 'too-large' }
        read.files.push({ path, text })
      }
      return read
    },
    realFolder: async (path) => linked(path, links)
  }
}
