import { createHash, createHmac, randomBytes } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import {
  observation,
  lastFourWeeks,
  type Observation,
  type ReviewHistoryReply
} from '../../../shared/workflow/review-history'
import { APP_FILES, type AppData } from '../../ports/app-data'

const file = APP_FILES.reviewHistory
/** „Aus“ steht in einer eigenen Datei: Es gilt auch, wenn das Löschen der Ereignisse scheitert (V11). */
const offFile = APP_FILES.reviewHistoryOff
const stored = v.strictObject({ salt: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)), events: v.array(observation) })
const key = (root: AbsolutePath) => createHash('sha256').update(root).digest('hex')
const unavailable = { reason: 'unavailable' } as const
const notDeleted = { reason: 'not-deleted' } as const

function attempt(write: () => void) {
  try {
    write()
    return true
  } catch {
    return false
  }
}

/** Nur ein ausdrücklich angelegter Eintrag schaltet die Erfassung für eine Umgebung ein.
 * Der lokale Zufallsschlüssel wechselt bei jeder erneuten Einwilligung. */
export function createReviewHistory(data: AppData, clock: () => number = Date.now) {
  const stopped = new Set<string>()
  /** `null`: nicht lesbar. `undefined`: nichts erfasst. */
  function load(id: string) {
    const checked = data.readChecked(file)
    if (!checked.ok) return null
    const value = checked.value?.[id]
    if (value === undefined) return
    const parsed = v.safeParse(stored, value)
    return parsed.success ? parsed.output : null
  }
  /** Im Zweifel aus: Eine nicht lesbare Abschaltung erfasst nichts. */
  function isOff(id: string) {
    if (stopped.has(id)) return true
    const off = data.readChecked(offFile)
    return !off.ok || off.value?.[id] === true
  }
  function readState(root: AbsolutePath): ReviewHistoryReply {
    const id = key(root)
    const state = load(id)
    if (isOff(id)) return state === undefined ? { enabled: false, events: [] } : notDeleted
    if (state === null) return unavailable
    return state ? { enabled: true, events: lastFourWeeks(state.events, clock()) } : { enabled: false, events: [] }
  }
  function read(root: AbsolutePath): ReviewHistoryReply {
    try {
      return readState(root)
    } catch {
      return unavailable
    }
  }
  function stop(root: AbsolutePath): ReviewHistoryReply {
    const id = key(root)
    stopped.add(id)
    const marked = attempt(() => data.setKey(offFile, id, true))
    attempt(() => data.setKey(file, id, undefined))
    const result = read(root)
    // Erst wenn „Aus“ dauerhaft gilt, braucht es die Sperre dieses Laufs nicht mehr.
    const off = data.readChecked(offFile)
    if (marked && off.ok && off.value?.[id] === true) stopped.delete(id)
    return result
  }
  function start(root: AbsolutePath): ReviewHistoryReply {
    const id = key(root)
    const current = load(id)
    if (current === null) return unavailable
    // Eine erneute Einwilligung beginnt mit neuem Schlüssel, auch über Reste einer gescheiterten Löschung.
    const fresh = !current || isOff(id)
    data.setKey(offFile, id, undefined)
    const off = data.readChecked(offFile)
    if (!off.ok || off.value?.[id] !== undefined) return unavailable
    stopped.delete(id)
    if (fresh) data.setKey(file, id, { salt: randomBytes(32).toString('hex'), events: [] })
    return load(id) ? read(root) : unavailable
  }
  function set(root: AbsolutePath, enabled: boolean): ReviewHistoryReply {
    if (!enabled) return stop(root)
    try {
      return start(root)
    } catch {
      return unavailable
    }
  }
  function record(root: AbsolutePath, path: string, kind: Observation['kind']) {
    try {
      const id = key(root)
      if (isOff(id)) return
      const state = load(id)
      if (!state) return
      const at = clock()
      const ticket = createHmac('sha256', state.salt).update(path).digest('hex')
      const events = lastFourWeeks(state.events, at)
      events.push({ kind, at, ticket })
      data.setKey(file, id, { salt: state.salt, events })
    } catch {
      // Ein Fehler der freiwilligen Auswertung darf die Prüfung oder Ticketänderung nicht beeinflussen.
    }
  }
  return { read, set, record }
}
