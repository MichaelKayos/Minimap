import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import {
  localVersion,
  versionText,
  type LocalVersion,
  type HistoryAction,
  type HistoryReply
} from '../../shared/markdown-history'
import type { AppData, HistoryFile, HistoryIndex } from '../ports/app-data'

interface Limits {
  enabled: boolean
  days: number
  perFile: number
  bytes: number
}
const catalog = v.strictObject({ entries: v.array(localVersion), pending: v.array(v.pipe(v.string(), v.uuid())) })
const unavailable = { reason: 'unavailable' } as const
const missing = { reason: 'missing' } as const

/** Neueste zuerst. Benannte und vor einer Wiederherstellung gesicherte Stände bleiben geschützt. */
function retain(entries: LocalVersion[], limits: Limits, now: number) {
  const count = new Map<string, number>()
  let used = 0
  const cutoff = now - limits.days * 86400000
  let full = false
  return entries.filter((entry) => {
    if (entry.kind !== 'automatic') return true
    const saved = count.get(entry.path) ?? 0
    if (entry.at < cutoff || saved >= limits.perFile) return false
    // Ist der jüngere Stand zu groß, weichen auch alle älteren automatischen Stände.
    if (full || used + entry.bytes > limits.bytes) {
      full = true
      return false
    }
    count.set(entry.path, saved + 1)
    used += entry.bytes
    return true
  })
}

/** Der Index enthält nur Metadaten. Eine einzelne Version braucht genau eine weitere JSON-Datei. */
function filesOf(data: AppData, root: AbsolutePath) {
  const folder = createHash('sha256').update(root).digest('hex')
  const index: HistoryIndex = `markdown-history/${folder}/index.json`
  const file = (id: string): HistoryFile => `markdown-history/${folder}/v-${id}.json`

  function read() {
    const current = data.inspect(index)
    if (current.kind === 'missing') return []
    if (current.kind !== 'read') return undefined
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
    data.setKey(index, 'catalog', { entries, pending: [] })
    return true
  }

  function commit(previous: LocalVersion[], entries: LocalVersion[]) {
    const retained = new Set(entries)
    const pending = previous.filter((entry) => !retained.has(entry)).map((entry) => entry.id)
    if (!pending.length && previous.length === entries.length) return true
    // Ein Abbruch zwischen Index und Löschung wird beim nächsten Zugriff aufgeholt.
    data.setKey(index, 'catalog', { entries, pending })
    return !pending.length || purge(entries, pending)
  }

  function load(id: string) {
    const current = data.inspect(file(id))
    if (current.kind !== 'read') return undefined
    const parsed = v.safeParse(versionText, current.value['text'])
    return parsed.success ? parsed.output : undefined
  }
  function store(previous: LocalVersion[], id: string, text: string) {
    // Solange der neue Eintrag noch nicht im Index steht, ist er nur eine angefangene Sicherung.
    data.setKey(index, 'catalog', { entries: previous, pending: [id] })
    data.setKey(file(id), 'text', text)
  }
  return { read, commit, load, store }
}

type Action = HistoryAction | { action: 'automatic'; path: string; text: string }

function prepare(request: Extract<Action, { action: 'name' | 'restore' | 'automatic' | 'checkpoint' }>, now: number) {
  const { action, path } = request
  const body = action === 'restore' ? request.current : request.text
  const entry: LocalVersion = {
    id: randomUUID(),
    path,
    at: now,
    bytes: Buffer.byteLength(body, 'utf8'),
    kind:
      request.action === 'checkpoint'
        ? request.kind
        : action === 'name'
          ? 'named'
          : action === 'restore'
            ? 'before'
            : 'automatic',
    name: action === 'name' ? request.name : null
  }
  if (request.action === 'checkpoint' && request.kind === 'handoff' && request.notes) entry.notes = request.notes
  return { body, entry }
}

function selectVersion(files: ReturnType<typeof filesOf>, entries: LocalVersion[], request: Action) {
  if (!('id' in request)) return { entries }
  const item = entries.find((entry) => entry.id === request.id && entry.path === request.path)
  if (!item) return missing
  if (request.action === 'remove') return { entries: entries.filter((entry) => entry !== item) }
  const text = files.load(item.id)
  return text === undefined ? unavailable : { entries, text }
}

function canReplace(request: Extract<Action, { action: 'checkpoint' }>, current: LocalVersion | undefined) {
  if (request.expected !== undefined && request.expected !== (current?.id ?? null)) return false
  return request.kind !== 'handoff' || !current?.notes?.length || !!request.notes?.length
}

function runAction(data: AppData, root: AbsolutePath, request: Action, limits: Limits, now: number): HistoryReply {
  const { path, action } = request
  const files = filesOf(data, root)
  const previous = files.read()
  if (!previous) return unavailable
  const selection = selectVersion(files, retain(previous, limits, now), request)
  if ('reason' in selection) return selection
  let entries = selection.entries
  const text = 'text' in selection ? selection.text : undefined

  if (action === 'checkpoint') {
    const current = entries.find((item) => item.path === path && item.kind === request.kind)
    if (!canReplace(request, current)) return missing
    entries = entries.filter((item) => item !== current)
  }
  if (action === 'name' || action === 'restore' || action === 'automatic' || action === 'checkpoint') {
    const { body, entry } = prepare(request, now)
    entries = retain([entry, ...entries], limits, now)
    if (!entries.includes(entry)) return { reason: 'full' }
    files.store(previous, entry.id, body)
  }
  if (!files.commit(previous, entries)) return unavailable
  const result = { entries: entries.filter((entry) => entry.path === path) }
  return text === undefined ? result : { ...result, text }
}

export function createMarkdownHistory(data: AppData, limits: () => Limits, clock: () => number = Date.now) {
  function run(root: AbsolutePath, request: Action): HistoryReply {
    try {
      return runAction(data, root, request, limits(), clock())
    } catch {
      return unavailable
    }
  }
  function automatic(root: AbsolutePath, path: string, text: string): boolean {
    if (!limits().enabled) return true
    return !('reason' in run(root, { action: 'automatic', path, text }))
  }
  return { run, automatic }
}
