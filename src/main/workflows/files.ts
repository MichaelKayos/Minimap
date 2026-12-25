import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { isFolderName } from '../../shared/workflow/board-folders'
import type { EnvironmentFiles, Refused, TextVersion, UpdateResult } from '../ports/environment-files'

const minimap = childEntry(ROOT_ENTRY, '.minimap')
const folder = childEntry(minimap, 'workflows')
const outside: Refused = { reason: 'outside' }

function definition(name: string): EntryPath | undefined {
  return name.length > '.bpmn'.length && name.endsWith('.bpmn') && isFolderName(name)
    ? childEntry(folder, name)
    : undefined
}

/** Ob der Dateiport einen Text dieser Länge mit seiner Standardgrenze als Datei ablehnt. */
export const exceedsFile = (text: string) => new TextEncoder().encode(text).length > 1_000_000

/** Nur Texte schreiben, die der Dateiport wieder lesen kann. */
function invalidText(text: string): Refused | undefined {
  if (text.includes('\0')) return { reason: 'not-text' }
  return exceedsFile(text) ? { reason: 'too-large' } : undefined
}

/** Die Dateinamen beziehen sich immer auf die gewählte Umgebung. XML verarbeitet der BPMN-Import. */
export function createWorkflowFiles(files: EnvironmentFiles, environment: AbsolutePath) {
  // Der Port folgt sonst auch Verweisen in andere Teile des Projekts.
  const kind = (path: EntryPath) => files.kind(environment, path, { follow: false })

  async function directories(create = false): Promise<Refused | undefined> {
    for (const path of [minimap, folder]) {
      let found = await kind(path)
      if (create && typeof found === 'object' && found.reason === 'missing') {
        const made = await files.makeFolder(environment, path)
        if (typeof made === 'object') return made
        found = await kind(path)
      }
      if (typeof found === 'object') return found
      if (found !== 'folder') return found === 'link' ? outside : { reason: 'not-a-file' }
    }
    return undefined
  }

  async function list(): Promise<string[] | Refused> {
    const blocked = await directories()
    if (blocked) return blocked.reason === 'missing' ? [] : blocked
    const entries = await files.list(environment, folder)
    if (!Array.isArray(entries)) return entries
    return entries
      .filter((entry) => entry.kind === 'file' && definition(entry.name))
      .map((entry) => entry.name)
      .sort()
  }

  async function check(path: EntryPath, create = false): Promise<Refused | undefined> {
    const blocked = await directories(create)
    if (blocked) return blocked
    const found = await kind(path)
    if (typeof found === 'object') return create && found.reason === 'missing' ? undefined : found
    if (found === 'link') return outside
    if (create) return { reason: 'exists' }
    return found === 'file' ? undefined : { reason: 'not-a-file' }
  }

  async function read(name: string): Promise<TextVersion | Refused> {
    const path = definition(name)
    if (!path) return outside
    return (await check(path)) ?? files.readText(environment, path)
  }

  async function write(name: string, text: string, version?: string): Promise<UpdateResult> {
    const path = definition(name)
    if (!path) return outside
    const blocked = invalidText(text) ?? (await check(path, version === undefined))
    if (blocked) return version !== undefined && blocked.reason === 'missing' ? { reason: 'changed' } : blocked
    return files.update(environment, path, () => text, { expect: version === undefined ? 'absent' : { version } })
  }

  /** Nach dem Kopieren bleibt bei Konflikten die Kopie erhalten. Auch sie kann inzwischen bearbeitet sein. */
  async function rename(
    name: string,
    next: string,
    version: string
  ): Promise<TextVersion | (Refused & { created?: string })> {
    const path = definition(name)
    if (!path || !definition(next)) return outside
    const source = await read(name)
    if ('reason' in source) return source
    if (source.version !== version) return { reason: 'changed' }
    const info = await files.stat(environment, path)
    if ('reason' in info) return info
    if (!info.writable) return { reason: 'read-only' }
    const copy = await write(next, source.text)
    if ('reason' in copy) return copy
    const target = await read(next)
    if ('reason' in target || target.version !== copy.version) return { reason: 'changed', created: next }
    const removed = await remove(name, version)
    return removed === 'removed' ? target : { ...removed, created: next }
  }

  async function remove(name: string, version: string): Promise<'removed' | Refused> {
    const path = definition(name)
    if (!path) return outside
    const blocked = await check(path)
    if (blocked) return blocked
    const info = await files.stat(environment, path)
    if ('reason' in info) return info
    if (!info.writable) return { reason: 'read-only' }
    return files.remove(environment, path, { expect: { version } })
  }

  return {
    remove,
    list,
    read,
    create: (name: string, text: string) => write(name, text),
    save: (name: string, text: string, version: string) => write(name, text, version),
    rename
  }
}
