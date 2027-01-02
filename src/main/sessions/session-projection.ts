/** Führt den Anbieterstatus mit dem aktuellen Start und dessen Prozessbeleg zusammen. */
import * as v from 'valibot'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { absolutePathSchema, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { Session } from '../../shared/session'
import type { SessionEndReason, SessionRecord } from '../../shared/sessions/session-record'
import type { SessionChange, SessionStart } from './session-start'

interface Projection {
  get(id: SessionId): SessionRecord | undefined
  change(id: SessionId, patch: SessionChange): void
  start(input: SessionStart): SessionRecord
  finish(id: SessionId, reason: SessionEndReason): void
  moved(id: SessionId, handle: SessionId): boolean
  activity(id: SessionId, value: SessionRecord['activity']): void
  isUnread(id: SessionId): boolean
  providerEnded(row: SessionRecord): boolean
  keep(id: SessionId, lastActivity: number): boolean
}
export function sessionProjection({
  get,
  change,
  start,
  finish,
  moved,
  activity,
  isUnread,
  providerEnded,
  keep
}: Projection) {
  function linkPredecessor(row: Session) {
    if (get(row.id)) return
    for (const old of row.replaces ?? []) if (moved(old, row.id)) return
  }
  /** Eine Meldung des Anbieters kann veraltet sein, etwa nach einem Wechsel der Kennung. */
  function project(environment: AbsolutePath, row: Session, keepEnd = false): Session {
    const cwd = v.safeParse(absolutePathSchema, row.cwd)
    if (!cwd.success) return row
    linkPredecessor(row)
    if (isUnread(row.id)) return { ...row, status: undefined, unclear: true }
    const kind = row.kind ?? 'terminal'
    // Alte fremde Verläufe bleiben beim Anbieter lesbar. Eine Liste allein soll sie nicht erneut anmelden.
    const old = kind !== 'native' && row.status === 'ended' && !keep(row.id, row.lastActivity)
    if (old && !get(row.id)) return row
    const before = start({
      kind,
      provider: row.providerId ?? DEFAULT_PROVIDER_ID,
      account: row.account,
      handle: row.id,
      place: {
        environment,
        cwd: cwd.output,
        ...(row.worktree && { worktree: v.parse(absolutePathSchema, row.worktree) })
      },
      holder: kind === 'native' ? 'core' : 'external',
      // Native Chats führt nur Minimap; jede andere, die hier zuerst auftaucht, hat jemand anderes gestartet.
      own: kind === 'native',
      title: row.title,
      createdAt: row.lastActivity
    })
    const result = reconcile(before, environment, kind, row, keepEnd)
    return before.origin.starter ? { ...result, starter: before.origin.starter } : result
  }
  function reconcile(
    before: SessionRecord,
    environment: AbsolutePath,
    kind: SessionRecord['kind'],
    row: Session,
    keepEnd: boolean
  ): Session {
    if (before.kind !== kind || before.place.environment !== environment) return row
    // Der Status einer alten Anbieterkennung nach /clear gilt nicht für den Nachfolger.
    if (before.backend.handles.at(-1) !== row.id && before.backend.catalogueId !== row.id) return row
    if (before.lifecycle === 'unclear') {
      if (
        kind === 'terminal' &&
        row.status === 'ended' &&
        before.holder === 'external' &&
        !before.writer &&
        providerEnded(before)
      ) {
        finish(row.id, 'exited')
        return row
      } else return { ...row, status: undefined, unclear: true }
    }
    updateMetadata(before, row)
    if (keepEnd) return { ...row, status: 'ended' }
    return projectStatus(get(row.id)!, row)
  }
  function updateMetadata(before: SessionRecord, row: Session) {
    const origin = {
      ...before.origin,
      ...(row.origin && { source: row.origin }),
      ...(row.automatic && { automatic: true }),
      ...(row.startedFrom && { startedFrom: row.startedFrom })
    }
    if (JSON.stringify(origin) !== JSON.stringify(before.origin)) change(row.id, { origin })
    if (row.title !== undefined && row.title !== before.title) change(row.id, { title: row.title })
    const provider = row.providerId ?? before.backend.provider
    const account = row.account ?? before.backend.account
    if (provider !== before.backend.provider || account !== before.backend.account)
      change(row.id, { backend: { ...before.backend, provider, ...(account && { account }) } })
  }
  function projectStatus(before: SessionRecord, row: Session): Session {
    if (before.kind === 'native' && before.lifecycle === 'ended' && !row.status) return { ...row, status: 'ended' }
    if (before.backend.terminalId && before.lifecycle !== 'ended') {
      if (row.status && row.status !== 'ended') activity(row.id, row.status)
      return row
    }
    updateLifecycle(before, row)
    const current = get(row.id)!
    const status =
      current.lifecycle === 'ended' ? 'ended' : current.activity === 'unknown' ? undefined : current.activity
    return { ...row, status, ...(current.title && { title: current.title }) }
  }
  function updateLifecycle(before: SessionRecord, row: Session) {
    if (before.backend.terminalId && row.status && row.status !== 'ended') {
      const { terminalId: _old, ...backend } = before.backend
      change(row.id, { backend, holder: 'external' })
    }
    if (row.status === 'ended' && before.lifecycle === 'ended') return
    if (row.status === 'ended' && before.own && before.kind === 'terminal' && !providerEnded(before)) return
    if (row.status === 'ended') finish(row.id, 'exited')
    else if (row.status) change(row.id, { lifecycle: 'live', reason: undefined })
    else if (before.lifecycle === 'ended') change(row.id, { lifecycle: 'unreconciled', reason: undefined })
    if (row.status !== 'ended') activity(row.id, row.status ?? 'unknown')
  }

  return project
}
