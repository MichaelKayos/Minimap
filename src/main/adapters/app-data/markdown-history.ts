import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { localVersion, versionText, type LocalVersion } from '../../../shared/markdown-history'
import type { AppData, HistoryFile, HistoryIndex } from '../../ports/app-data'
import type { VersionHistory } from '../../ports/editor-profile'
import { contentOf } from '../../ports/stored-content'

const catalog = v.strictObject({ entries: v.array(localVersion), pending: v.array(v.pipe(v.string(), v.uuid())) })
/** Der Index enthält nur Metadaten. Eine einzelne Version braucht genau eine weitere JSON-Datei. */
export function filesOf(data: AppData, root: AbsolutePath): VersionHistory {
  const folder = createHash('sha256').update(root).digest('hex')
  const index: HistoryIndex = `markdown-history/${folder}/index.json`
  const file = (id: string): HistoryFile => `markdown-history/${folder}/v-${id}.json`

  function read() {
    const current = data.read(index)
    if (!current.ok) return undefined
    if (current.value === undefined) return []
    const parsed = v.safeParse(catalog, current.value['catalog'])
    if (!parsed.success) return undefined
    const { entries, pending } = parsed.output
    if (pending.length) {
      if (pending.some((id) => entries.some((entry) => entry.id === id))) return undefined
      if (!purge(entries, pending)) return undefined
    }
    return entries
  }

  function purge(entries: LocalVersion[], pending: string[]) {
    for (const id of pending) if (data.removeHistoryVersion(file(id))) return false
    return data.setKey(index, 'catalog', { entries, pending: [] }).ok
  }

  function commit(previous: LocalVersion[], entries: LocalVersion[]) {
    const retained = new Set(entries)
    const pending = previous.filter((entry) => !retained.has(entry)).map((entry) => entry.id)
    if (!pending.length && previous.length === entries.length) return true
    // Ein Abbruch zwischen Index und Löschung wird beim nächsten Zugriff aufgeholt.
    if (!data.setKey(index, 'catalog', { entries, pending }).ok) return false
    return !pending.length || purge(entries, pending)
  }

  function load(id: string) {
    const parsed = v.safeParse(versionText, contentOf(data.read(file(id)))?.['text'])
    return parsed.success ? parsed.output : undefined
  }
  function store(previous: LocalVersion[], id: string, text: string) {
    // Solange der neue Eintrag noch nicht im Index steht, ist er nur eine angefangene Sicherung.
    if (!data.setKey(index, 'catalog', { entries: previous, pending: [id] }).ok) return false
    return data.setKey(file(id), 'text', text).ok
  }
  return { read, load, store, commit }
}
