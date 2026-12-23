import { isDeepStrictEqual } from 'node:util'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { asObject } from '../../../shared/util/as-object'
import { ticketLocation } from '../../../shared/workflow/markdown'
import { relativePath } from '../../../shared/workflow/paths'
import { reviewNotes, type reviewNotesReply } from '../../../shared/workflow/review-notes'
import { returnLedger, type ReviewDocuments } from '../../ports/review-profile'
import { APP_FILES, type AppData } from '../../ports/app-data'

type Reply = v.InferOutput<typeof reviewNotesReply>
const file = APP_FILES.reviewNotes
const invalid = { reason: 'invalid' } as const
const unavailable = { reason: 'unavailable' } as const
const storageKey = v.pipe(v.string(), v.parseJson(), v.strictTuple([v.string(), v.string()]))

function journals(data: AppData, root: AbsolutePath) {
  try {
    const stored = data.readChecked(file)
    if (!stored.ok) return unavailable
    const entries = []
    for (const [key, value] of Object.entries(stored.value ?? {})) {
      const parsed = v.safeParse(storageKey, key)
      if (!parsed.success || parsed.output[0] !== root) continue
      const path = parsed.output[1]
      if (relativePath(path) !== path || !ticketLocation(path)) continue
      const state = decode(value)
      // Ein kaputter Eintrag fehlt nur in der Übersicht; Schreiben lässt ihn unverändert (`access`).
      if ('reason' in state) continue
      if (state.journal.length) entries.push({ path, journal: state.journal })
    }
    return { entries }
  } catch {
    return unavailable
  }
}

function decode(value: unknown): Reply {
  if (value === undefined) return { notes: [], journal: [] }
  const parsed = v.safeParse(reviewNotes, value)
  return parsed.success ? parsed.output : invalid
}

const historyKey = (root: string, path: string) => JSON.stringify([root, path, 'returns'])

function decodeLedger(raw: unknown, path: string) {
  const parsed = v.safeParse(returnLedger, raw === undefined ? { entries: [] } : raw)
  if (!parsed.success) return
  const { entries, pending } = parsed.output
  if (pending && pending.ticket.path !== path) return
  if (entries.every((entry) => entry.ticket.path === path)) return parsed.output
  return
}

/** Notizen und Rückgabe müssen in derselben Änderung sichtbar werden. */
export function jsonReviewDocuments(data: AppData): ReviewDocuments {
  return {
    journals: (root) => journals(data, root),
    notes(root, path, change) {
      const key = JSON.stringify([root, path])
      try {
        const read = data.readChecked(file)
        if (!read.ok) return unavailable
        if (!change) return decode(read.value?.[key])
        let reply: Reply = unavailable
        data.update(
          file,
          (current) => {
            const entries = asObject(current)
            const state = decode(entries[key])
            reply = 'reason' in state ? state : change(state)
            return 'reason' in reply ? undefined : { ...entries, [key]: reply }
          },
          { onCorrupt: 'preserve' }
        )
        return reply
      } catch {
        return unavailable
      }
    },
    history(root, path) {
      const stored = data.readChecked(file)
      return stored.ok ? decodeLedger(stored.value?.[historyKey(root, path)], path) : undefined
    },
    changeHistory(root, path, change) {
      const id = historyKey(root, path)
      const key = JSON.stringify([root, path])
      let written = false
      try {
        if (!data.readChecked(file).ok) return false
        data.update(
          file,
          (current) => {
            const all = asObject(current)
            const history = decodeLedger(all[id], path)
            if (!history) return undefined
            const notes = decode(all[key])
            if (!change(history, 'reason' in notes ? undefined : notes)) return undefined
            const next = { ...all, [id]: history }
            if (!('reason' in notes) && all[key] !== undefined && !isDeepStrictEqual(all[key], notes)) next[key] = notes
            written = true
            return next
          },
          { onCorrupt: 'preserve' }
        )
        return written
      } catch {
        return false
      }
    }
  }
}
