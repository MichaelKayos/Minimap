/**
 * Was die App-Daten zu einem gelöschten Chat noch halten (remote-control/382). Welcher Bestand wie räumt, steht in der
 * Tabelle `ports/app-data-stores.ts`; ein neuer mit `key` oder `rows` ohne Schritt hier ist ein Typfehler.
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { identityOf } from '../../../shared/remote/rows'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { STORES_BY_CHAT, type StoresWith } from '../../ports/app-data-stores'
import type { Profile } from '../../ports/profile'
import type { SessionRemains } from '../../ports/session-remains'
import { writeFailure } from '../../ports/stored-content'

/** Unter diesen Schlüsseln kann ein Chat stehen: seiner Kennung und der einer Zeile in den Listen (`identityOf`). */
const keysOf = (session: string): string[] => [session, identityOf({ kind: 'native', id: session as SessionId })]

const keysIn = (sessions: ReadonlySet<string>): ReadonlySet<string> => new Set([...sessions].flatMap(keysOf))
const sizeOf = (entries: unknown): number =>
  Array.isArray(entries) ? entries.length : Object.keys(asObject(entries)).length
const without = (entries: unknown, gone: ReadonlySet<unknown>): unknown =>
  Array.isArray(entries)
    ? entries.filter((one) => !gone.has(one))
    : Object.fromEntries(Object.entries(asObject(entries)).filter(([key]) => !gone.has(key)))

/** Unter einer gelöschten Kennung entsteht kein Eintrag mehr, auch nicht aus einer Arbeit, die noch unterwegs war. */
export function withoutDeleted(data: AppData, isDeleted: (session: string) => boolean): AppData {
  const files: ReadonlySet<string> = new Set(STORES_BY_CHAT.map((name) => APP_FILES[name]))
  const sessionIn = (key: string): string => {
    if (!key.startsWith('[')) return key
    try {
      const [kind, id] = JSON.parse(key) as unknown[]
      return kind === 'native' && typeof id === 'string' ? id : key
    } catch {
      return key
    }
  }
  /** Die Liste schreibt sich im Ganzen: Gelöschtes fällt dabei heraus. */
  function leftOf(next: unknown): unknown {
    const { order, sessions } = asObject(next)
    const gone = new Set([...Object.keys(asObject(sessions)), ...(Array.isArray(order) ? order.map(String) : [])])
    for (const key of gone) if (!isDeleted(sessionIn(key))) gone.delete(key)
    return gone.size ? { ...asObject(next), order: without(order, gone), sessions: without(sessions, gone) } : next
  }
  return {
    ...data,
    setKey: (file, key, value) =>
      value !== undefined && files.has(file) && isDeleted(sessionIn(key))
        ? { ok: false, reason: 'io' }
        : data.setKey(file, key, value),
    update: (file, change, options) =>
      data.update(file, file === APP_FILES.chatList ? (current) => leftOf(change(current)) : change, options)
  }
}

type AppFileName = keyof typeof APP_FILES
type Stores = Pick<Profile, 'heldMessages' | 'chatWakes' | 'chatLinks' | 'boardSessions'> & {
  chatList: { forget(rows: ReadonlySet<string>): boolean }
}

export function sessionRemains(data: AppData, stores: Stores): readonly SessionRemains[] {
  /** Über den Port, nicht an ihm vorbei: Er merkt sich, was er las. */
  const drop: Record<StoresWith<'key'>, (key: string) => boolean> = {
    chatWakes: (key) => stores.chatWakes.save(key, undefined),
    heldMessages: (key) => stores.heldMessages.save(key, []),
    chatLinks: (key) => stores.chatLinks.save(key, []),
    answerSenders: (key) => !writeFailure(data.setKey(APP_FILES.answerSenders, key, undefined)),
    nativeDrafts: (key) => !writeFailure(data.setKey(APP_FILES.nativeDrafts, key, undefined)),
    studioTool: (key) => !writeFailure(data.setKey(APP_FILES.studioTool, key, undefined))
  }
  /**
   * Der Inhalt; oder ob damit schon alles getan ist. In einer kaputten Datei findet niemand mehr einen Eintrag: Sie bleibt
   * liegen, bis das nächste Schreiben sie beiseitelegt, und darauf zu warten hielte den Vermerk für immer offen.
   */
  function entriesOf(name: AppFileName): { there: Record<string, unknown> } | { isDone: boolean } {
    const read = data.read(APP_FILES[name])
    return read.ok ? { there: read.value ?? {} } : { isDone: read.reason === 'corrupt' }
  }
  /** Was in der Datei steht, zählt: Einen Eintrag, den diese Fassung nicht versteht, kennt der Port nicht. */
  const byKey = (name: StoresWith<'key'>): SessionRemains => ({
    name,
    clear(sessions) {
      const read = entriesOf(name)
      if ('isDone' in read) return read.isDone
      const keys = [...sessions].flatMap(keysOf).filter((key) => Object.hasOwn(read.there, key))
      return keys.map(drop[name]).every(Boolean)
    }
  })
  /** Schreibt, was `change` übrig lässt, `undefined` nichts; eine kaputte Datei bleibt, wie sie ist (wie in `entriesOf`). */
  function rewritten(name: AppFileName, change: (stored: Record<string, unknown>) => unknown): boolean {
    const written = data.update(APP_FILES[name], (current) => change(asObject(current)), { onCorrupt: 'preserve' })
    return !writeFailure(written) || (!written.ok && written.reason === 'corrupt')
  }
  /**
   * Ein alter Bestand, den niemand mehr schreibt: Nur dieser Eintrag geht. `at`: Die Einträge stehen unter diesem
   * Schlüssel, sonst ganz oben.
   */
  const fromOld =
    (name: StoresWith<'rows'>, at?: 'sessions' | 'order'): SessionRemains['clear'] =>
    (sessions) => {
      const gone = keysIn(sessions)
      return rewritten(name, (stored) => {
        const before = at ? stored[at] : stored
        const left = without(before, gone)
        if (sizeOf(left) === sizeOf(before)) return undefined
        return at ? { ...stored, [at]: left } : left
      })
    }
  const rows: Record<StoresWith<'rows'>, SessionRemains['clear']> = {
    // Am Port vorbei: Passt ein Eintrag nicht zum Schema, liest er keinen, und ihre Texte blieben liegen.
    nativeAutomations(sessions) {
      const isGone = (one: unknown): boolean => sessions.has(String(asObject(asObject(one)['job'])['sessionId']))
      return rewritten('nativeAutomations', (stored) => {
        const jobs = Array.isArray(stored['jobs']) ? stored['jobs'] : []
        return jobs.some(isGone) ? { ...stored, jobs: jobs.filter((one) => !isGone(one)) } : undefined
      })
    },
    boardSessions(sessions) {
      const read = entriesOf('boardSessions')
      if ('isDone' in read) return read.isDone
      return Object.keys(read.there)
        .map((root) => stores.boardSessions.unlink(root as AbsolutePath, ({ session }) => sessions.has(session)))
        .every(Boolean)
    },
    chatList: (sessions) => stores.chatList.forget(keysIn(sessions)),
    sessionFavorites: fromOld('sessionFavorites'),
    chatReads: fromOld('chatReads'),
    chatGroups: fromOld('chatGroups', 'sessions'),
    chatOrder: fromOld('chatOrder', 'order'),
    nativeOwnerOptions: fromOld('nativeOwnerOptions', 'sessions'),
    nativeAllowedBy: fromOld('nativeAllowedBy', 'sessions'),
    nativeCommandReceipts: fromOld('nativeCommandReceipts', 'sessions')
  }
  const byRow = (name: StoresWith<'rows'>): SessionRemains => ({ name, clear: rows[name] })
  return [
    // Zuerst, was sonst noch etwas auslöst.
    byKey('chatWakes'),
    byKey('heldMessages'),
    byRow('nativeAutomations'),
    ...STORES_BY_CHAT.filter((name) => name !== 'chatWakes' && name !== 'heldMessages').map(byKey),
    byRow('boardSessions'),
    byRow('chatList'),
    byRow('sessionFavorites'),
    byRow('chatReads'),
    byRow('chatGroups'),
    byRow('chatOrder'),
    { ...byRow('nativeOwnerOptions'), afterOld: true },
    { ...byRow('nativeAllowedBy'), afterOld: true },
    { ...byRow('nativeCommandReceipts'), afterOld: true }
  ]
}
