/** Entwürfe gehören dem Fenster. Die Chatdatei behält den letzten Stand der älteren App (E382). */
import * as v from 'valibot'
import { savedDraft, type SavedDraft } from '../../../shared/sessions/native-draft'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeEntry, NativeHistory, StoredChatNotice } from '../../ports/native-history'
import { usableContent, writeFailure } from '../../ports/stored-content'

const file = APP_FILES.nativeDrafts
// Nach dem Leeren bleibt nur die Sicherung der beim Lesen beschädigten Zeile.
const backup = v.strictObject({ environment: v.string(), cwd: v.string(), unreadable: v.array(v.unknown()) })
const record = v.object({
  environment: v.string(),
  cwd: v.string(),
  draft: savedDraft,
  legacy: v.optional(v.string()),
  alternatives: v.optional(v.array(savedDraft)),
  dismissed: v.optional(v.string()),
  unreadable: v.optional(backup.entries.unreadable)
})
type RecordOfDraft = v.InferOutput<typeof record>
const busy = { reason: 'busy' } as const
const storage = { reason: 'storage' } as const
const ok = { value: true } as const
const idOf = (entry: NativeEntry) => entry.conversation.snapshot.sessionId

/** Eine Bearbeitung nach dem Rückwechsel bleibt neben der neueren Fassung erhalten. */
function imported(entry: NativeEntry, known?: RecordOfDraft): RecordOfDraft | undefined {
  const { environment, cwd, draft } = entry
  if (!draft || known?.legacy === draft.revision) return known
  const base = { environment, cwd, draft, legacy: draft.revision }
  if (!known || known.draft.revision === known.legacy) return { ...known, ...base }
  const alternatives = known.alternatives ?? []
  if (known.draft.revision !== draft.revision && !alternatives.some((item) => item.revision === draft.revision))
    return { ...known, legacy: draft.revision, alternatives: [...alternatives, draft] }
  return { ...known, legacy: draft.revision }
}

/** Zugriff und Modellauswahl allein machen keinen Entwurf aus. */
function empty(draft: SavedDraft) {
  return !(
    draft.text ||
    draft.quote ||
    draft.items.length ||
    draft.references.length ||
    draft.plan ||
    draft.review ||
    draft.mail ||
    draft.planning
  )
}

export function withNativeDrafts(history: NativeHistory, data: AppData): NativeHistory {
  const legacy = new Map<string, SavedDraft | undefined>()
  const handovers = new Map<string, string>()
  const damaged = new Map<string, string>()
  const notices = new Map<string, { notice: StoredChatNotice; revision: string }>()
  const composerKey = (root: string, id: string) => JSON.stringify([root, id])
  function write(key: string, next: RecordOfDraft, previous: string | null): NativeReply<true> {
    const result = data.update(
      file,
      (current) => {
        const rows = asObject(current)
        const found = rows[key]
        if (found !== undefined && !v.is(record, found)) {
          if (v.is(backup, found) && found.environment === next.environment && previous === null)
            return { ...rows, [key]: { ...found, ...next } }
          // Nur den beim Lesen gesehenen Defekt ersetzen, die Rohdaten am selben Schlüssel behalten.
          if (damaged.get(key) !== JSON.stringify(found) || (legacy.get(key)?.revision ?? null) !== previous) return
          return { ...rows, [key]: { ...next, legacy: previous ?? undefined, unreadable: [found] } }
        }
        if ((found?.draft.revision ?? null) !== previous) return
        return { ...rows, [key]: { ...found, ...next } }
      },
      { onCorrupt: 'copy' }
    )
    if (result.ok) damaged.delete(key)
    else if (result.reason === 'unchanged') return busy
    return writeFailure(result) ? storage : ok
  }
  function load(entries: NativeEntry[]) {
    notices.clear()
    for (const entry of entries) {
      damaged.delete(idOf(entry))
      legacy.set(idOf(entry), entry.draft)
    }
    const stored = usableContent(data.read(file))
    if ('reason' in stored) return
    const changes = new Map<string, RecordOfDraft>()
    for (const entry of entries) {
      const key = idOf(entry)
      const value = stored.value?.[key]
      const parsed = v.safeParse(v.optional(record), value)
      if (!parsed.success) {
        damaged.set(key, JSON.stringify(value))
        continue
      }
      const next = imported(entry, parsed.output)
      if (!next) continue
      if (next !== parsed.output) changes.set(key, next)
      const revision = next.alternatives?.at(-1)?.revision
      if (revision && revision !== next.dismissed)
        notices.set(key, {
          notice: { id: key, environment: entry.environment, name: entry.title, reason: 'draft-versions' },
          revision
        })
      entry.draft = next.draft
    }
    // Ein einziger atomarer Umzug. Nach einem Abbruch steht die Quelle weiter im Chat.
    if (changes.size)
      data.update(
        file,
        (current) => {
          const rows = asObject(current)
          for (const [key, next] of changes)
            if (JSON.stringify(rows[key]) === JSON.stringify(stored.value?.[key]))
              rows[key] = { ...asObject(rows[key]), ...next }
          return rows
        },
        { onCorrupt: 'copy' }
      )
  }
  return {
    ...history,
    draftInChat: (id) => !!legacy.get(id),
    notices: () => [...history.notices(), ...Array.from(notices.values(), ({ notice }) => notice)],
    drafts: {
      read(root, id) {
        const key = composerKey(root, id)
        damaged.delete(key)
        const saved = usableContent(data.read(file))
        if ('reason' in saved) return storage
        const row = saved.value?.[key]
        if (row === undefined || (v.is(backup, row) && row.environment === root)) return { value: undefined }
        const parsed = v.safeParse(record, row)
        if (!parsed.success) {
          damaged.set(key, JSON.stringify(row))
          return storage
        }
        return parsed.output.environment === root ? { value: parsed.output.draft } : storage
      },
      write: (root, id, previous, draft) =>
        write(composerKey(root, id), { environment: root, cwd: root, draft }, previous),
      clear(root, id, previous) {
        const key = composerKey(root, id)
        const result = data.update(
          file,
          (current) => {
            const rows = asObject(current)
            const row = rows[key]
            if (!v.is(record, row) || row.draft.revision !== previous) return
            if (row.unreadable) rows[key] = { environment: row.environment, cwd: row.cwd, unreadable: row.unreadable }
            else delete rows[key]
            return rows
          },
          { onCorrupt: 'preserve' }
        )
        return writeFailure(result) ? storage : ok
      },
      save({ environment, cwd, draft, conversation }, previous) {
        if (!draft) return storage
        const key = conversation.snapshot.sessionId
        // Nur den bereits angezeigten Stand quittieren. Eine spätere Fassung meldet sich wieder.
        const dismissed = empty(draft) ? notices.get(key)?.revision : undefined
        const result = write(key, { environment, cwd, draft, ...(dismissed && { dismissed }) }, previous)
        if ('value' in result) {
          if (dismissed) notices.delete(key)
          handovers.delete(key)
          if (!legacy.has(key)) legacy.set(key, undefined)
        }
        return result
      }
    },
    load() {
      const entries = history.load()
      if ('value' in entries) load(entries.value)
      return entries
    },
    save(entry) {
      const key = idOf(entry)
      // Bis zur ersten eigenen Sicherung am Chat kann ein gescheiterter Start
      // mit einer geänderten Fassung des Composers wiederholt werden.
      const last = handovers.get(key)
      if (entry.draft && (!legacy.has(key) || (last && last !== entry.draft.revision))) {
        const saved = write(key, { environment: entry.environment, cwd: entry.cwd, draft: entry.draft }, last ?? null)
        if ('reason' in saved) return saved
        handovers.set(key, entry.draft.revision)
        legacy.set(key, undefined)
      }
      return history.save({ ...entry, draft: legacy.get(key) })
    }
  }
}
