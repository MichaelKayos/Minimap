/** Dieselbe Datei als Ziel, Suchtreffer, Indexeintrag und Vorschau (dateien/93, 97). */
import { asObject, isRecord } from '@src/shared/util/as-object'
import { sha1OfBytes, sha256OfText } from '@src/main/adapters/node-hash'
import { servicesOf } from '../fakes/agent-board'
import { fieldShowing, fileServicesOver } from '../fakes/file-reading'
import { SECRET_NAME, SECRET_TEXT } from './data-folder-world'
import type { gateOver, OperationRow } from './data-folder-operations'

const document = `docs/${SECRET_NAME}.md`
const image = `docs/${SECRET_NAME}.svg`
const text = `# ${SECRET_TEXT}\n\n[Link](${SECRET_NAME}.md)`
const version = sha256OfText(text)
const expectedHash = sha1OfBytes(Buffer.from(text))
const stored = {
  [document]: text,
  [image]: `<svg xmlns="http://www.w3.org/2000/svg"><title>${SECRET_TEXT}</title></svg>`
}

/** Bei bloßen Bestätigungen zeigt erst ein Treffer, ob der geschützte Pfad erreichbar war. */
function evidence(operation: string, answer: unknown) {
  if (!isRecord(answer) || !('value' in answer)) return answer
  if (answer['value'] === true || operation === 'files.show-preview' || operation === 'files.review-notes')
    return SECRET_NAME
  if (operation === 'files.document-image') {
    const data = asObject(answer['value'])['data']
    if (typeof data === 'string') return Buffer.from(data, 'base64').toString()
  }
  return answer
}

export function fileRows(over: typeof gateOver): Record<string, OperationRow> {
  function row(verb: string, input: (path: string) => object): OperationRow {
    const operation = 'files.' + verb
    return {
      files: 'rule',
      probe: () => ({
        stored,
        // Der Index folgt keinem Verzeichnisverweis. Ein ausgehender Link auf dessen Ziel muss dennoch verschwinden.
        ...(verb === 'markdown-links' ? { beside: { 'start.md': `[Ziel](${document})` } } : {}),
        ...(verb === 'markdown-suggestions' || verb === 'search' ? { finds: true as const } : {}),
        callers: ['external', 'minimap-agent'],
        async call(world, caller) {
          const path = world.entry(verb === 'document-image' ? image : document)
          const services = servicesOf(
            fileServicesOver(world.files, {
              async search(_, found) {
                found([{ path, text: SECRET_TEXT, line: 1, column: 1, ranges: [{ start: 0, end: 1 }] }])
                return { complete: true }
              }
            })
          )
          try {
            const gate = over(world, { services, previewFields: fieldShowing(path) })
            const { answer } = await gate.answer(
              operation,
              input(path),
              caller === 'external' ? caller : 'minimap-agent'
            )
            if (verb === 'markdown-links' && path === document) {
              const second = await gate.answer(
                operation,
                { path: 'start.md' },
                caller === 'external' ? caller : 'minimap-agent'
              )
              return [answer, second.answer]
            }
            return evidence(operation, answer)
          } finally {
            services.dispose()
          }
        }
      })
    }
  }
  const file = (path: string) => ({ path })
  return {
    'files.link-target': row('link-target', file),
    'files.existing-files': row('existing-files', (path) => ({ paths: [path] })),
    'files.review-current': row('review-current', (path) => ({ path, version })),
    'files.review-source': row('review-source', (path) => ({ path, version })),
    'files.markdown-current': row('markdown-current', (path) => ({ path, expectedHash })),
    'files.document-image': row('document-image', file),
    'files.review-notes': row('review-notes', file),
    'files.link-excerpt': row('link-excerpt', file),
    'files.markdown-links': row('markdown-links', file),
    'files.markdown-suggestions': row('markdown-suggestions', () => ({})),
    'files.watch-folder': row('watch-folder', (path) => ({ path: path.slice(0, path.lastIndexOf('/')) })),
    'files.watch': row('watch', file),
    'files.read': row('read', file),
    'files.search': row('search', () => ({})),
    'files.search-text': row('search-text', () => ({ query: SECRET_TEXT })),
    'files.show-preview': row('show-preview', (path) => ({ path, slot: 'p1' }))
  }
}
