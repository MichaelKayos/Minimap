/**
 * Das Session-Register eines Profils. Kennungen von Anbietern sind Suchschlüssel, keine neuen Sessions.
 * Die Datei enthält weder PTY-Ausgabe noch Nachrichten. Nur der letzte Stand einer Runde wird geschrieben.
 */
import { terminalStop } from './registered-terminal'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { afterRestart, endedOrigin, excessSessions, retentionFloor, savedFence } from './session-retention'
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../shared/brands'
import type { SessionEndReason, SessionRecord } from '../../shared/sessions/session-record'
import { asObject } from '../../shared/util/as-object'
import { type ProcessProof, owner, processState, exitedSession, runningElsewhere, turnOwners } from './session-owners'
import { backgroundStart, startedRecord, type SessionChange, type SessionStart } from './session-start'
import { registeredTerminal } from './registered-terminal'
import { abandoned, mayHandOver, maySettle, starterCurrent, mergeRows, savedIds, restoreAll } from './stored-rows'
import type { SessionFile } from '../ports/session-file'
import { sessionProjection } from './session-projection'
import { createStateSource } from '../page/state-source'
import type { Logger } from '../ports/logger'

export type SessionRegister = ReturnType<typeof createSessionRegister>
const FORMAT = 1

export function createSessionRegister(file: SessionFile, log: Pick<Logger, 'error'>, now = Date.now) {
  const read = file.read()
  let data = read.ok ? read.value : undefined
  let writable = read.ok && (data === undefined || data['format'] === FORMAT)
  // Stopp und Anbieterabfrage dürfen einen einmal gesehenen Prozess nicht unabhängig freigeben.
  const observed = new Set<SessionId>()
  function providerEnded(row: SessionRecord) {
    const saved = file.read()
    if (!saved.ok || unread.has(row.id)) return false
    const state = processState(saved.value?.['sessionOwners'], row, file.turnProcess, processes.get(row.id))
    if (state === 'running') observed.add(row.id)
    return state === 'ended' || (state === 'unknown' && !observed.has(row.id))
  }
  const processes = new Map<SessionId, ProcessProof>()
  const records = new Map<SessionId, SessionRecord>()
  const handles = new Map<SessionId, SessionId>()
  const get = (id: SessionId) => records.get(handles.get(id) ?? id)
  let changes = createStateSource<[row: SessionRecord]>()
  const pendingWriters = new Map<SessionId, NonNullable<SessionRecord['writer']>>()
  function markWriter(id: SessionId, patch: Pick<SessionRecord, 'writer' | 'fence'>) {
    const row = get(id)
    // Nur die Freigabe des betroffenen Schreibers bestätigt das Ende, nie das Einlesen der Liste.
    if (row?.kind === 'native' && row.lifecycle === 'unclear' && !patch.writer && row.writer?.fence === patch.fence)
      finish(id, 'closed')
    else if (row) change(id, patch)
    else if (patch.writer) pendingWriters.set(id, patch.writer)
    else pendingWriters.delete(id)
  }
  let fenceFloor = savedFence(data?.['fenceFloor'])
  let seq = 0
  const dirty = new Set<SessionId>()
  const stored = new Set<SessionId>()
  let scheduled = false

  function index(row: SessionRecord) {
    records.set(row.id, row)
    for (const handle of row.backend.handles) handles.set(handle, row.id)
    seq = Math.max(seq, row.seq)
  }
  const interrupted = new Map<SessionId, number>()
  /** Sessions, deren Zeile in der Datei nicht lesbar ist: unklar, bis eine Fassung sie liest oder der Nutzer sie löscht. */
  const unread = new Set<SessionId>()
  const deleted = new Set<SessionId>()
  const isUnread = (id: SessionId) => unread.has(handles.get(id) ?? id)
  /** Nimmt den Platz einer Session ein, deren Zeile nicht lesbar ist. Ein eigener Schreiber endet zuerst. */
  function hold(standIn: SessionRecord) {
    const known = standIn.backend.handles.flatMap((handle) => get(handle) ?? [])
    if (known.some((row) => row.writer)) return
    const row = known.find(({ id }) => unread.has(id)) ?? { ...standIn, seq: Math.max(seq, standIn.seq) + 1 }
    for (const old of known) {
      if (old === row) continue
      unread.delete(old.id)
      evict(old)
    }
    unread.add(row.id)
    index(row)
    for (const { backend } of [...known, standIn]) for (const handle of backend.handles) handles.set(handle, row.id)
    if (!known.includes(row)) changes.emit(row)
  }
  // Nach dem Neustart ist auch die reine Bindung zunächst unklar. Nur für genau diesen Stand
  // darf ein ebenfalls freier Verlauf sie bestätigen. Ein Auftrag hätte ein eigenes Schreibrecht.
  const idleBindings = new WeakSet<SessionRecord>()
  function restore(row: SessionRecord) {
    if (records.has(row.id) || row.backend.handles.some((handle) => handles.has(handle))) return
    stored.add(row.id)
    if (runningElsewhere(data?.['turnOwners'], row, file.turnProcess)) return index(row)
    if (row.origin.singleTurn && row.lifecycle !== 'ended') interrupted.set(row.id, row.seq)
    const restored = afterRestart(file.decorate?.(row) ?? row)
    if (row.kind === 'native' && row.lifecycle === 'live' && row.activity === 'free' && row.writer?.by === 'native')
      idleBindings.add(restored)
    if (exitedSession(data?.['sessionOwners'], row, file.turnProcess)) {
      index({ ...restored, lifecycle: 'ended', reason: 'exited', activity: 'free', origin: endedOrigin(row) })
      dirty.add(row.id)
    } else index(restored)
  }
  if (writable) restoreAll(data, hold, restore)

  function evict(row: SessionRecord) {
    fenceFloor = Math.max(fenceFloor, row.fence)
    observed.delete(row.id)
    processes.delete(row.id)
    stored.delete(row.id)
    records.delete(row.id)
    for (const handle of row.backend.handles) handles.delete(handle)
  }
  let compact = interrupted.size > 0 || dirty.size > 0
  for (const row of excessSessions(records.values())) {
    evict(row)
    compact = true
  }
  let oldest = retentionFloor(records.values())
  if (compact) queueMicrotask(flush)

  // Auch schon aus dem Speicher verdrängte Einzelturns abschließen, ohne einen neueren Stand zu ersetzen.
  function recover(row: SessionRecord) {
    return row.origin.singleTurn && interrupted.get(row.id) === row.seq ? afterRestart(row) : row
  }

  function afterSave({
    removed,
    standIns,
    refused
  }: Pick<ReturnType<typeof mergeRows>, 'removed' | 'standIns' | 'refused'>) {
    for (const id of savedIds(dirty, refused, (text) => log.error('sessions.register', text))) stored.add(id)
    dirty.clear()
    interrupted.clear()
    deleted.clear()
    standIns.forEach(hold)
    compact = false
    for (const row of removed) {
      const local = records.get(row.id)
      if (local?.lifecycle === 'ended' && !local.writer && !local.observers.length) evict(local)
    }
    oldest = retentionFloor(records.values())
  }

  function flush(force = false, claim?: SessionId, settling?: SessionRecord, handover?: SessionRecord) {
    scheduled = false
    if (!writable) return false
    if (!force && !dirty.size && !compact) return true
    let removed: SessionRecord[] = []
    let standIns: SessionRecord[] = []
    let refused: ReturnType<typeof mergeRows>['refused'] = []
    let occupied = false
    const written = file.update((current) => {
      const value = asObject(current)
      if (current !== undefined && value['format'] !== FORMAT) return undefined
      const next = mergeRows(value['byEnvironment'], { records, dirty, stored, deleted, recover }, claim)
      if (handover && !mayHandOver(next.groups, handover)) return undefined
      if (settling) {
        const id = settling.id
        if (!maySettle(next, settling, records.get(id)?.seq)) return undefined
        if (processState(value['sessionOwners'], settling, file.turnProcess, processes.get(id)) === 'running')
          return undefined
      }
      occupied = !!next.occupied
      if (occupied || (claim && next.refused.some((row) => row.id === claim))) return undefined
      ;({ removed, standIns, refused } = next)
      const fresh = (row: SessionRecord) => dirty.has(row.id) && !stored.has(row.id)
      const floor = Math.max(fenceFloor, savedFence(value['fenceFloor']))
      return {
        ...value,
        format: FORMAT,
        fenceFloor: removed.reduce((max, row) => Math.max(max, row.fence), floor),
        sessionOwners: turnOwners(value['sessionOwners'], next.groups, fresh, file.turnProcess, 'session', processes),
        turnOwners: turnOwners(value['turnOwners'], next.groups, fresh, file.turnProcess),
        byEnvironment: next.byEnvironment
      }
    })
    if (written.ok) afterSave({ removed, standIns, refused })
    else if (occupied) return 'busy' as const
    else log.error('sessions.register', written.reason)
    return written.ok && (!!claim || !refused.length)
  }
  function schedule() {
    if (scheduled) return
    scheduled = true
    queueMicrotask(flush)
  }
  function publish(value: SessionRecord, persist: boolean, defer = false) {
    const row = { ...(file.decorate?.(value) ?? value), updatedAt: now(), seq: ++seq }
    index(row)
    if (persist && writable) {
      dirty.add(row.id)
      schedule()
    }
    if (!defer) changes.emit(row)
    return row
  }
  function change(id: SessionId, patch: SessionChange, persist = true) {
    const before = get(id)
    if (!before || unread.has(before.id)) return before
    const row = { ...before, ...patch }
    if (row.lifecycle === 'ended') row.origin = endedOrigin(row)
    if (Object.keys(patch).every((key) => Object.is(Reflect.get(before, key), Reflect.get(row, key)))) return before
    return publish(row, persist)
  }
  /** Ein bekannter Eintrag mit den Bezügen, die seither dazukamen. */
  function decorated(found: SessionRecord) {
    const refreshed = file.decorate?.(found)
    if (
      refreshed &&
      (JSON.stringify(refreshed.origin) !== JSON.stringify(found.origin) ||
        JSON.stringify(refreshed.backend) !== JSON.stringify(found.backend))
    )
      return publish(refreshed, true)
    return found
  }
  function start(input: SessionStart, options: { defer?: boolean; confirmIdle?: boolean } = {}) {
    const id = input.handle ?? v.parse(sessionIdSchema, randomUUID())
    const found = get(id)
    if (found) {
      if (unread.has(found.id)) return found
      if (options.confirmIdle && input.own && idleBindings.has(found))
        return change(id, { own: true, lifecycle: 'live', activity: 'free', reason: undefined }) ?? found
      // Die Liste des Anbieters war schneller als der Start, oder die Zeile ist älter als das Feld.
      return decorated((input.own && change(id, { own: true })) || found)
    }
    const writer = pendingWriters.get(id) ?? null
    pendingWriters.delete(id)
    return publish(startedRecord(input, { id, writer, at: now() }), true, options.defer)
  }
  function moved(id: SessionId, handle: SessionId, bind = false) {
    const row = get(id)
    if (!row) return false
    const prior = get(handle)
    if (prior) {
      if (
        !bind ||
        prior.own !== false ||
        prior.kind !== 'terminal' ||
        prior.place.environment !== row.place.environment ||
        prior.writer ||
        prior.observers.length ||
        prior.backend.handles.length !== 1 ||
        isUnread(handle)
      )
        return false
      dirty.delete(prior.id)
      evict(prior)
      deleted.add(prior.id)
    }
    if (unread.has(row.id)) handles.set(handle, row.id)
    change(id, { backend: { ...row.backend, catalogueId: undefined, handles: [...row.backend.handles, handle] } })
    return true
  }
  function finish(id: SessionId, reason: SessionEndReason) {
    observed.delete(get(id)?.id ?? id)
    processes.delete(get(id)?.id ?? id)
    return change(id, {
      lifecycle: 'ended',
      reason,
      activity: 'free',
      writer: null,
      ...(get(id)?.observers.length && { observers: [] })
    })
  }
  /**
   * Der Nutzer hat die Session gelöscht: Ihre Zeilen gehen, auch unlesbare, die sonst nie gingen. `false`: Sie stehen noch in
   * der Datei; der nächste Aufruf versucht es wieder.
   */
  function forget(id: SessionId): boolean {
    const row = get(id)
    if (row) {
      unread.delete(row.id)
      dirty.delete(row.id)
      evict(row)
      for (const handle of row.backend.handles) deleted.add(handle)
      // Auch Kennungen aus weiteren Zeilen und Nachfolger, die der Anbieter nannte.
      for (const [handle, owner] of handles) if (owner === row.id && handles.delete(handle)) deleted.add(handle)
    }
    if (deleted.size) {
      compact = true
      flush()
    }
    return writable && !deleted.has(row?.id ?? id)
  }
  function activity(id: SessionId, value: SessionRecord['activity']) {
    return change(id, { activity: value }, false)
  }
  const project = sessionProjection({
    get,
    change,
    start,
    finish,
    moved,
    activity,
    isUnread,
    providerEnded,
    keep: (id, time) => time > oldest || pendingWriters.has(id)
  })
  function background(id: SessionId, environment: string, folder: string, provider: string = DEFAULT_PROVIDER_ID) {
    const input = backgroundStart(id, environment, folder, provider)
    if (!input) return
    start(input)
    change(id, { lifecycle: 'live', activity: 'running', reason: undefined })
  }
  return {
    start,
    markWriter,
    starterCurrent: (row: SessionRecord) => starterCurrent(file, row, FORMAT),
    /** Das Ende erst nach der gesicherten Freigabe zeigen. Beim Schreibfehler bleibt auch der Beleg. */
    settle(row: SessionRecord, reason: SessionEndReason) {
      if (get(row.id) !== row || row.writer || unread.has(row.id)) return false
      const pending = dirty.has(row.id)
      const done = publish(
        { ...row, lifecycle: 'ended', reason, activity: 'free', observers: [], origin: endedOrigin(row) },
        true,
        true
      )
      if (flush(true, undefined, row) !== true) {
        index(row)
        if (!pending) dirty.delete(row.id)
        return false
      }
      observed.delete(row.id)
      processes.delete(row.id)
      changes.emit(done)
      return true
    },
    providerEnded,
    previousTerminal(row: SessionRecord) {
      const saved = file.read()
      return saved.ok ? terminalStop(row, file.turnProcess, owner(saved.value?.['sessionOwners'], row)) : undefined
    },
    markFirst(id: SessionId, revision?: string) {
      const row = get(id)
      if (row?.origin.firstTurn !== 'prepared') return true
      const origin = { ...row.origin, firstTurn: 'sent' as const }
      if (origin.composer && revision) origin.composerRevision ??= revision
      const next = publish({ ...row, origin }, true, true)
      if (flush(true, undefined, undefined, next) === true) {
        changes.emit(next)
        return true
      }
      index(row)
      dirty.delete(id)
      return false
    },
    abandoned: (row: SessionRecord) => abandoned(file, row, FORMAT),
    processState(row: SessionRecord) {
      const saved = file.read()
      if (!saved.ok || unread.has(row.id)) return 'unavailable'
      return processState(saved.value?.['sessionOwners'], row, file.turnProcess, processes.get(row.id))
    },
    process(id: SessionId, pid: number, startedAt = now()) {
      if (
        processes.has(id) ||
        !Number.isSafeInteger(pid) ||
        pid <= 0 ||
        pid > 0x7fffffff ||
        !Number.isFinite(startedAt) ||
        startedAt <= 0
      )
        return
      processes.set(id, { pid, start: { startedAt, stamp: file.turnProcess?.startOf?.(pid) } })
      dirty.add(id)
      flush()
    },
    project,
    terminal: registeredTerminal(start, change, get, finish),
    background,
    get,
    moved,
    change,
    finish,
    forget,
    activity,
    subscribe: (listener: (row: SessionRecord) => void) => changes.on(listener),
    get writable() {
      return writable
    },
    get sequence() {
      return seq
    },
    fenceFloor: () => fenceFloor,
    snapshot: () => ({ seq, records: [...records.values()] }),
    name: 'sessions.register',
    commit(id?: SessionId) {
      if (!writable) {
        const retry = file.read()
        if (!retry.ok || (retry.value && retry.value['format'] !== FORMAT)) return false
        data = retry.value
        fenceFloor = Math.max(fenceFloor, savedFence(data?.['fenceFloor']))
        restoreAll(data, hold, restore)
        writable = true
      }
      const saved = flush(true, id)
      if (saved !== true) return saved
      if (!id) return true
      const row = get(id)
      if (!row || !stored.has(id) || unread.has(id)) return false
      changes.emit(row)
      return true
    },
    discardStart(id: SessionId) {
      const row = get(id)
      if (!row || row.lifecycle !== 'starting' || stored.has(id) || unread.has(id)) return
      dirty.delete(id)
      if (row.writer) pendingWriters.set(id, row.writer)
      evict(row)
    },
    shutdown() {
      flush()
    },
    dispose() {
      changes = createStateSource<[row: SessionRecord]>()
      flush()
    }
  }
}
