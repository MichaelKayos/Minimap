/**
 * Einmaliger Umzug der fünf alten Verzeichnisse ins Register. Die Originale bleiben als Sicherung
 * unverändert. Unbekannte Kennungen bleiben erhalten, bis der Anbieter ihren Ort nennt.
 */
import { sessionIdFrom, type SessionId } from '../../../shared/brands'
import { automaticIdsFrom } from '../../../shared/sessions/automatic'
import { epicSessionsFrom } from '../../../shared/workflow/epic-sessions'
import type { PathPlatform } from '../../../shared/path-containment'
import type { SessionRecord } from '../../../shared/sessions/session-record'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { StoredRead } from '../../ports/stored-content'

const previous: readonly AppFile[] = [
  APP_FILES.startedFrom,
  APP_FILES.automaticSessions,
  APP_FILES.sessionAccounts,
  APP_FILES.epicSessions,
  APP_FILES.directAliases
]
const target = APP_FILES.sessionRegister

/** AppData sichert eine beschädigte Datei vor dem ersten Schreiben und protokolliert ihren Namen. */
function recover(data: AppData, name: AppFile): StoredRead {
  const read = data.read(name)
  if (read.ok || read.reason !== 'corrupt') return read
  const saved = data.update(name, (current) =>
    current === undefined ? (name === target ? { format: 1 } : {}) : undefined
  )
  return saved.ok || saved.reason === 'unchanged' ? data.read(name) : read
}

/** Jeder Eintrag einmal, auch einer, den nur eine andere Fassung kennt: Der Umzug läuft bei jedem Start. */
const each = (entries: readonly unknown[]): unknown[] => [
  ...new Map(entries.map((entry) => [JSON.stringify(entry), entry])).values()
]
const listIn = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/** Nach einem Wechsel zur Vorversion fehlen unter Umständen nur einzelne Zuordnungen. */
function addMissing(name: AppFile, old: Record<string, unknown>, now: unknown) {
  const current = asObject(now)
  if (name === APP_FILES.automaticSessions)
    return { ...old, ...current, ids: each([...listIn(old['ids']), ...listIn(current['ids'])]) }
  if (name !== APP_FILES.epicSessions) return { ...old, ...current }
  const merged = { ...current }
  for (const [root, epics] of Object.entries(old)) {
    const links = { ...asObject(epics), ...asObject(current[root]) }
    for (const [key, ids] of Object.entries(asObject(epics)))
      if (Array.isArray(ids) && (links[key] === ids || Array.isArray(links[key])))
        links[key] = each([...listIn(ids), ...listIn(links[key])])
    merged[root] = links
  }
  return merged
}

function migrate(data: AppData): StoredRead {
  const read = recover(data, target)
  if (!read.ok) return read
  if (read.value && read.value['format'] !== 1) return { ok: false, reason: 'unsupported-version' }
  if (read.value?.['links'] !== undefined && !isRecord(read.value['links'])) return { ok: false, reason: 'corrupt' }
  const sources = new Map<AppFile, Record<string, unknown>>()
  for (const name of previous) {
    const from = recover(data, name)
    if (from.ok && from.value) sources.set(name, from.value)
  }
  if (!sources.size) return read
  const saved = data.update(
    target,
    (current) => {
      const value = asObject(current)
      if (current !== undefined && value['format'] !== 1) return undefined
      const before = asObject(value['links'])
      const links = { ...before }
      for (const [name, old] of sources) links[name] = addMissing(name, old, before[name])
      if (JSON.stringify(before) === JSON.stringify(links)) return undefined
      return { ...value, format: 1, links }
    },
    { onCorrupt: 'preserve' }
  )
  return saved.ok || saved.reason === 'unchanged' ? data.read(target) : { ok: false, reason: saved.reason }
}

/** Die alten Ports arbeiten auf den Feldern des neuen Dokuments. Andere Profildaten gehen unverändert durch. */
export function sessionLinks(
  data: AppData,
  paths: PathPlatform
): AppData & { decorate(row: SessionRecord): SessionRecord } {
  const migrated = migrate(data)
  let fields = asObject(migrated.ok ? migrated.value?.['links'] : undefined)
  let automatic = new Set(automaticIdsFrom(fields[APP_FILES.automaticSessions]))
  const epics = new Map<string, Map<SessionId, string[]>>()
  function epicIds(environment: string) {
    const cached = epics.get(environment)
    if (cached) return cached
    const ids = new Map<SessionId, string[]>()
    for (const [name, list] of Object.entries(epicSessionsFrom(fields[APP_FILES.epicSessions], environment, paths)))
      for (const id of list) ids.set(id, [...(ids.get(id) ?? []), name])
    epics.set(environment, ids)
    return ids
  }
  return {
    ...data,
    decorate(row) {
      const id = row.id
      const startedFrom = sessionIdFrom(asObject(fields[APP_FILES.startedFrom])[id])
      const account = asObject(fields[APP_FILES.sessionAccounts])[id]
      const alias = asObject(asObject(fields[APP_FILES.directAliases])[id])
      const conversation = sessionIdFrom(alias['conversation'])
      const handles =
        conversation && !row.backend.handles.includes(conversation)
          ? [...row.backend.handles, conversation]
          : row.backend.handles
      const names = epicIds(row.place.environment).get(id)
      return {
        ...row,
        backend: {
          ...row.backend,
          handles,
          ...(conversation && handles.at(-1) === conversation && { catalogueId: id }),
          ...(typeof account === 'string' && account && account.length <= 200 && { account })
        },
        origin: {
          ...row.origin,
          ...(startedFrom && { startedFrom }),
          ...(automatic.has(id) && { automatic: true }),
          ...(names && { epics: names })
        }
      }
    },
    read(file) {
      if (!previous.includes(file)) return data.read(file)
      if (!migrated.ok) return migrated
      const read = data.read(target)
      if (!read.ok) return read
      if (read.value && read.value['format'] !== 1) return { ok: false, reason: 'unsupported-version' }
      const value = asObject(read.value?.['links'])[file]
      return { ok: true, value: value === undefined ? undefined : asObject(value) }
    },
    update(file, change, options) {
      if (!previous.includes(file)) return data.update(file, change, options)
      if (!migrated.ok) return migrated
      let next: Record<string, unknown> | undefined
      const result = data.update(
        target,
        (current) => {
          const value = asObject(current)
          if (current !== undefined && value['format'] !== 1) return undefined
          const links = asObject(value['links'])
          const changed = change(links[file])
          if (changed === undefined) return undefined
          next = { ...links, [file]: changed }
          return { ...value, format: 1, links: next }
        },
        { onCorrupt: 'preserve' }
      )
      if (result.ok && next) {
        fields = next
        automatic = new Set(automaticIdsFrom(fields[APP_FILES.automaticSessions]))
        epics.clear()
      }
      return result
    }
  }
}
