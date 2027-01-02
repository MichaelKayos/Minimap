import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { routineKey, routineRunKey } from '../../shared/contract/events/workflow'
import type { CoreEvent } from '../../shared/contract/events'
import type { RoutineOrder, RoutineReply, RoutineRun } from '../../shared/remote/routines'
import { hasCredentials } from '../../shared/util/credentials'
import type { EventSink } from '../ports/event-sink'
import type { ProfileDocument } from '../ports/profile-document'
import { withRoutineCheckout } from './routine-checkout'
import { routineStore, type Receipt, type StoredRoutine } from './routine-store'
import { availableProviders, roleOf, routineTimeout, routineTurn, type TurnParts, type Outcome } from './routine-turn'
import type { RemoteSources, WakeFeed } from './sources'

interface Parts extends TurnParts {
  folders: Pick<import('../ports/native-folders').NativeFolders, 'claimWriter'>
  devices:
    | {
        list(): readonly { id: string; start: boolean; control: boolean }[]
        onChange(listener: () => void): () => void
      }
    | undefined
  checks: ReturnType<RemoteSources['screenChanges']>
  changes: ReturnType<RemoteSources['screenChanges']>
  file: ProfileDocument
  events: EventSink
  feed: Pick<WakeFeed, 'every'> | undefined
  open(): readonly AbsolutePath[]
  signalFor(root: AbsolutePath): AbortSignal
}
const eventData = v.object({
  environment: v.string(),
  ticket: v.optional(v.string()),
  feature: v.optional(v.string()),
  epic: v.optional(v.string())
})
type Action = RoutineOrder['action']
const storage = { reason: 'storage' } as const
const conflict = { reason: 'conflict' } as const
export type RoutineService = ReturnType<typeof createRoutines>

export function createRoutines(parts: Parts) {
  const { changes } = parts
  const store = routineStore(parts.file, changes.emit)
  // Externe Änderungen am Agentenprofil meldet der Katalog nicht. Nur laufende Turns teilen diesen Takt.
  let watching = 0
  let checking: ReturnType<typeof setInterval> | undefined
  function onTick(check: () => void) {
    const subscription = parts.checks.on(check)
    watching++
    checking ??= setInterval(parts.checks.emit, 1000)
    return () => {
      subscription.dispose()
      if (--watching === 0) {
        clearInterval(checking)
        checking = undefined
      }
    }
  }
  const active = new Map<string, { control: AbortController; granted: () => boolean }>()
  const permitted = (id?: string) => !!id && !!parts.devices?.list().some((d) => d.id === id && d.control && d.start)
  const detach = parts.devices?.onChange(() => {
    for (const { control, granted } of active.values()) if (!granted()) control.abort()
    changes.emit()
  })
  let disposed = false
  const open = (root: AbsolutePath) => !disposed && parts.open().includes(root)
  // Ein unterbrochener Start bleibt im Protokoll und wird nie automatisch wiederholt.
  store.recover()
  const unsaved = new Set<string>()
  function unconfirmed(row: Pick<StoredRoutine, 'id' | 'runs'>) {
    // Auch nach gescheiterter Wiederherstellung darf kein neuer Lauf den offenen Eintrag ersetzen.
    return unsaved.has(row.id) || (row.runs[0]?.status === 'running' && !active.has(row.id))
  }

  function retryDaily(row: StoredRoutine, source: RoutineRun['source'], outcome: Outcome, ended: number) {
    if (source === 'manual' && outcome.status !== 'done') return
    if (source === 'daily' && outcome.status === 'folder-busy') {
      const next = { 1: 2, 2: 4, 4: 8, 8: 15, 15: 15 } as const
      row.retryMinutes = row.retryMinutes ? next[row.retryMinutes] : 1
      row.retryAt = ended + row.retryMinutes * 60000
      return
    }
    delete row.retryAt
    delete row.retryMinutes
  }

  function finish(id: string, runId: string, outcome: Outcome) {
    const rows = store.read()
    const row = rows?.find((item) => item.id === id)
    const run = row?.runs[0]
    if (!rows) {
      unsaved.add(id)
      changes.emit()
      return
    }
    if (!row || !run || run.id !== runId) return
    const ended = Date.now()
    Object.assign(run, outcome, { ended })
    if (outcome.status !== 'start-storage') row.lastFinished = ended
    else if (run.source !== 'manual' && run.source !== 'daily') {
      // Pro Routine ist nur ein Lauf aktiv. Der letzte vorgemerkte Ereignisstart kam nicht beim Anbieter an.
      row.events?.pop()
    }
    retryDaily(row, run.source, outcome, ended)
    if (!store.write(rows)) {
      unsaved.add(id)
      changes.emit()
      return
    }
    if (outcome.status === 'done') {
      parts.events.publish('routine.completed', {
        environment: row.root,
        routine: v.parse(routineKey, id),
        run: v.parse(routineRunKey, runId)
      })
    }
  }

  async function execute(
    row: StoredRoutine,
    run: RoutineRun,
    data: string,
    control: AbortController,
    granted: () => boolean
  ) {
    const { root, config, id } = row
    const signal = AbortSignal.any([control.signal, parts.signalFor(root)])
    const timeout = setTimeout(() => control.abort(), routineTimeout)
    let result: Outcome
    try {
      result = await withRoutineCheckout(parts.folders, root, config.capabilityProfile, signal, () =>
        routineTurn(parts, { root, config, run, data, signal, onTick, current: () => open(root) && granted() })
      )
    } catch {
      result = { status: 'failed' }
    } finally {
      clearTimeout(timeout)
      active.delete(id)
    }
    finish(id, run.id, signal.aborted || !open(root) ? { status: 'interrupted' } : result)
  }

  function recordStart(rows: StoredRoutine[], row: StoredRoutine, run: RoutineRun, day?: string, receipt?: Receipt) {
    const previous = row.runs
    const previousDay = row.day
    const { retryAt, retryMinutes } = row
    if (day) {
      if (row.day !== day) delete row.retryMinutes
      row.day = day
      // Vor dem ersten Anbieteraufruf sichern. Nach einem Absturz nie blind wiederholen.
      delete row.retryAt
    }
    const last = previous[0]
    const replaceBusy =
      day && previousDay === day && retryAt !== undefined && last?.source === 'daily' && last.status === 'folder-busy'
    row.runs = [run, ...previous.slice(replaceBusy ? 1 : 0)].slice(0, 10)
    if (!store.write(rows, receipt)) {
      // Bei einem weiteren Treffer im selben Takt keinen ungestarteten Lauf mitschreiben.
      row.runs = previous
      if (retryAt !== undefined) row.retryAt = retryAt
      if (retryMinutes !== undefined) row.retryMinutes = retryMinutes
      if (previousDay) row.day = previousDay
      else delete row.day
      return false
    }
    return true
  }

  function start(
    rows: StoredRoutine[],
    row: StoredRoutine,
    source: RoutineRun['source'],
    data = '',
    day?: string,
    receipt?: Receipt
  ) {
    const granted = () => permitted(row.device) && (!receipt || permitted(receipt.device))
    if (!granted()) return { reason: 'rebind' } as const
    if (!open(row.root) || active.has(row.id) || unconfirmed(row)) return conflict
    const run: RoutineRun = {
      id: randomUUID(),
      source,
      revision: row.revision,
      agent: row.config.agent,
      capabilityProfile: row.config.capabilityProfile,
      provider: row.config.provider ?? 'claude-code',
      started: Date.now(),
      status: 'running'
    }
    if (!recordStart(rows, row, run, day, receipt)) return storage
    const control = new AbortController()
    active.set(row.id, { control, granted })
    void execute(row, run, data, control, granted)
    return list(rows, row.root)
  }

  function save(
    rows: StoredRoutine[],
    root: AbsolutePath,
    config: StoredRoutine['config'],
    receipt: Receipt,
    row?: StoredRoutine,
    bind = true
  ): RoutineReply {
    if (hasCredentials(JSON.stringify(config))) return { reason: 'invalid' }
    if (row) {
      if (bind) row.device = receipt.device
      delete row.retryAt
      delete row.retryMinutes
      delete row.suppressedAt
      row.config = config
      row.revision++
    } else {
      if (rows.filter((item) => item.root === root).length >= 20) return { reason: 'limit' }
      rows.push({ id: randomUUID(), root, config, device: receipt.device, revision: 1, runs: [] })
    }
    return store.write(rows, receipt) ? list(rows, root) : storage
  }

  function list(rows: StoredRoutine[], root: AbsolutePath) {
    // Alte oder zurückgezogene Kopplungen erteilen keinen Auftrag. Erst erneutes Speichern bindet das Gerät.
    const shown = store.list(rows, root, permitted)
    for (const item of shown.rows) {
      const run = item.runs[0]
      if (run && unconfirmed(item)) item.runs = [{ ...run, status: 'storage' }, ...item.runs.slice(1)]
    }
    return { ...shown, providers: availableProviders(parts, root) }
  }

  async function order(
    root: AbsolutePath,
    action: Action,
    authorized: () => boolean,
    device: string,
    request?: string
  ): Promise<RoutineReply> {
    if (!open(root) || !authorized() || !permitted(device)) return { reason: 'unavailable' }
    if (action.kind === 'save' && action.config.provider === 'ollama') {
      const lifetime = parts.signalFor(root)
      const role = await roleOf(parts, { root, config: action.config })
      if (lifetime.aborted || !authorized()) return { reason: 'unavailable' }
      if (!role?.model) return { reason: 'model' }
    }
    // Erst nach dem Lesen des Profils den aktuellen Stand und seine Revision prüfen.
    return apply(root, action, { device, request })
  }

  function apply(root: AbsolutePath, action: Action, receipt: Receipt): RoutineReply {
    if (!open(root) || !permitted(receipt.device)) return { reason: 'unavailable' }
    const content = store.load()
    if (!content) return storage
    const { rows, receipts } = content
    if (receipt.request) {
      const recent = receipts.filter(store.current)
      if (recent.some((r) => r.device === receipt.device && r.request === receipt.request)) return list(rows, root)
      if (recent.length >= 1024 && action.kind !== 'stop') return { reason: 'limit' }
    }
    if (action.kind === 'list') return list(rows, root)
    if (action.kind === 'save' && !action.previous) return save(rows, root, action.config, receipt)
    const target = action.kind === 'save' ? action.previous : action
    const row = rows.find((item) => item.root === root && item.id === target?.id)
    if (!row || row.revision !== target?.revision) return conflict
    return manage(rows, row, action, receipt)
  }

  function manage(
    rows: StoredRoutine[],
    row: StoredRoutine,
    action: Exclude<Action, { kind: 'list' }>,
    receipt: Receipt
  ): RoutineReply {
    const { root } = row
    const control = active.get(row.id)?.control
    if (action.kind === 'stop') {
      // Ein alter Bildschirm darf nie einen inzwischen neu gestarteten Lauf beenden.
      if (!control || row.runs[0]?.id !== action.run) return conflict
      control.abort()
      return list(rows, root)
    }
    if (control) return conflict
    if (action.kind === 'remove') {
      rows.splice(rows.indexOf(row), 1)
      if (!store.write(rows, receipt)) return storage
      unsaved.delete(row.id)
      return list(rows, root)
    }
    if (unconfirmed(row)) return storage
    if (action.kind !== 'save' && !permitted(row.device)) return { reason: 'rebind' }
    if (action.kind === 'run') return start(rows, row, 'manual', '', undefined, receipt)
    const config = action.kind === 'save' ? action.config : { ...row.config, enabled: !row.config.enabled }
    return save(rows, root, config, receipt, row, action.kind === 'save')
  }

  function dateValue(day: string) {
    return day.split('-').reduce((value, part) => value * 100 + Number(part), 0)
  }
  function tick() {
    if (!parts.open().length) return
    const now = new Date()
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
    const time = now.toTimeString().slice(0, 5)
    const rows = store.read() ?? []
    for (const row of rows) {
      const { config } = row
      if (!config.enabled || config.trigger !== 'daily') continue
      schedule(rows, row, day, time, now.getTime())
    }
  }
  function schedule(rows: StoredRoutine[], row: StoredRoutine, day: string, time: string, now: number) {
    if (row.day === day && row.retryAt !== undefined) {
      // Auch bei einem Schreibfehler der Wiederherstellung ist der vorige Ausgang ungewiss.
      if (row.runs[0]?.status === 'running') return
      if (now >= row.retryAt && time >= row.config.time && !active.has(row.id)) start(rows, row, 'daily', '', day)
      return
    }
    if (row.config.time !== time || (row.day && dateValue(row.day) >= dateValue(day))) return
    if (active.has(row.id)) {
      delete row.retryAt
      // Auch eine Überschneidung verbraucht den Termin für diesen Tag.
      row.day = day
      store.write(rows)
    } else start(rows, row, 'daily', '', day)
  }
  function hear({ name, payload }: CoreEvent) {
    if (name !== 'ticket.created' && name !== 'feature.completed' && name !== 'epic.completed') return
    const parsed = v.safeParse(eventData, payload)
    if (!parsed.success) return
    const { environment, ticket, feature, epic } = parsed.output
    const rows = store.read() ?? []
    for (const row of rows) {
      if (row.root !== environment || !row.config.enabled || row.config.trigger !== name) continue
      if (!permitted(row.device) || !open(row.root) || unconfirmed(row)) continue
      fromEvent(rows, row, name, ticket ?? feature ?? epic ?? '')
    }
  }
  function fromEvent(rows: StoredRoutine[], row: StoredRoutine, name: RoutineRun['source'], data: string) {
    // Auch verzögert eintreffende Ereignisse aus dem eigenen Lauf dürfen keine Kette starten.
    const now = Date.now()
    const recent = (row.events ?? []).filter((at) => at > now - 3600000)
    const ended = row.lastFinished
    if (active.has(row.id) || recent.length >= 10 || (ended !== undefined && now - ended < 60000)) {
      // Bei einer Ereignisflut pro Minute nur den ersten Ausfall melden.
      if (row.suppressedAt === undefined || now - row.suppressedAt >= 60000) {
        row.suppressedAt = now
        store.write(rows)
      }
      return
    }
    const previous = row.events
    row.events = [...recent, now]
    if ('reason' in start(rows, row, name, data)) {
      if (previous) row.events = previous
      else delete row.events
    }
  }
  const stop = parts.feed?.every(hear)
  const timer = setInterval(tick, 15000)
  return {
    order,
    onChanged: changes.on,
    dispose() {
      disposed = true
      clearInterval(timer)
      stop?.()
      detach?.()
      for (const { control } of active.values()) control.abort()
    }
  }
}
