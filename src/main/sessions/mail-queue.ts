import { randomUUID } from 'node:crypto'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ProjectStop } from '../../shared/cli-calls/types'
import type { MailJob, MailSummary } from '../../shared/sessions/native-mail'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { NativeSessions } from './native-sessions'
import type { NativeConversation } from './native-conversation'
import type { Grant } from './mail-grants'
import { localWork, mailDelivery, type Owner } from './mail-delivery'
import { active, fail, outstanding, reconcile, type Part } from './mail-journal'

export function summarize(job: MailJob) {
  const included = job.voices.filter((v) => v.status === 'answered').map((v) => v.messageId)
  const part: MailSummary = { id: randomUUID(), included, status: 'waiting' }
  job.summaries.push(part)
  return part
}
function recipient(job: MailJob, part: Part) {
  return 'messageId' in part ? part.sessionId : job.sessionId
}
function parts(job: MailJob): Part[] {
  return [...job.voices, ...job.summaries]
}

export function mailQueue(
  sessions: NativeSessions,
  notify: (id: SessionId) => void,
  current: (id: SessionId) => Grant | undefined,
  texts?: PromptTextOf
) {
  const owners = new WeakMap<Part, Owner>()
  const grants = new WeakMap<Part, Grant>()
  const reservations = new WeakSet<Part>()
  const returns = new WeakMap<MailJob, Grant>()
  const inflight = new Set<Part>()
  const timers = new Map<AbsolutePath, ReturnType<typeof setTimeout>>()
  const tracked = new Set<AbsolutePath>()
  const delivery = mailDelivery(sessions, texts)
  let disposed = false
  function schedule(root: AbsolutePath) {
    if (disposed || timers.has(root) || !tracked.has(root)) return
    // Lokale Folgeaufträge und der Abschlussschritt des Anbieters haben Vorrang.
    timers.set(
      root,
      setTimeout(() => {
        timers.delete(root)
        pump(root)
      }, 50)
    )
  }
  function attach(source: NativeConversation, part: Part, owner: Owner, grant?: Grant) {
    owners.set(part, owner)
    if (grant) {
      grants.set(part, grant)
      reservations.add(part)
    } else grants.delete(part)
    tracked.add(source.entry.environment)
    schedule(source.entry.environment)
  }
  function releaseUnused(part: Part) {
    const grant = grants.get(part)
    if (!grant || !reservations.delete(part)) return
    grant.budget.remaining++
    if ('target' in part && part.target.kind === 'new' && !part.sessionId) grant.budget.starts++
  }
  function publish(job: MailJob) {
    for (const part of parts(job)) {
      if (part.status === 'failed' || part.status === 'cancelled') releaseUnused(part)
    }
    const grant = returns.get(job)
    if (grant && (job.summaries.length || !job.voices.some(outstanding))) {
      if (!job.summaries.some((s) => grants.has(s))) grant.budget.remaining++
      returns.delete(job)
    }
    if (!parts(job).some(outstanding)) {
      for (const part of parts(job)) {
        owners.delete(part)
        grants.delete(part)
      }
    }
    notify(job.sessionId)
    for (const v of job.voices) if (v.sessionId) notify(v.sessionId)
  }
  function persist(source: NativeConversation, job: MailJob) {
    const saved = sessions.saveLinks()
    publish(job)
    schedule(source.entry.environment)
    return 'value' in saved
  }
  function valid(source: NativeConversation, part: Part, id: SessionId) {
    const owner = owners.get(part)
    const grant = grants.get(part)
    return (
      !disposed &&
      !!owner?.(id) &&
      (!grant || current(source.snapshot.sessionId) === grant) &&
      'value' in sessions.find(source.entry.environment, source.snapshot.sessionId)
    )
  }
  async function start(source: NativeConversation, job: MailJob, part: Part) {
    part.status = 'starting'
    inflight.add(part)
    try {
      if (!persist(source, job)) return fail(part, 'storage')
      const grant = grants.get(part)
      const result = await delivery.send({
        source,
        job,
        part,
        automatic: !!grant,
        allowed: (id) => part.status === 'starting' && valid(source, part, id)
      })
      if ('reason' in result) {
        if (result.reason === 'busy' && sessionsBusy(source, job, part)) part.status = 'waiting'
        else fail(part, result.reason)
      } else {
        reservations.delete(part)
        part.status = 'running'
        if (grant) rememberChild(grant, part)
      }
    } catch {
      fail(part, 'unclear')
    } finally {
      inflight.delete(part)
      persist(source, job)
    }
  }
  function rememberChild(grant: Grant, part: Part) {
    if (!('messageId' in part) || part.target.kind !== 'new' || !part.sessionId) return
    if (!grant.budget.targets.includes(part.sessionId)) grant.budget.targets.push(part.sessionId)
  }
  function sessionsBusy(source: NativeConversation, job: MailJob, part: Part) {
    const id = recipient(job, part)
    if (!id) return false
    const peer = sessions.find(source.entry.environment, id)
    return 'value' in peer && localWork(peer.value)
  }
  function update(source: NativeConversation, job: MailJob, part: Part) {
    if (inflight.has(part) || !outstanding(part)) return
    if (part.status === 'waiting' && !owners.has(part))
      part.status = job.actor === 'human' && 'messageId' in part ? 'paused' : 'cancelled'
    if (!active(part)) return
    const id = recipient(job, part)
    const item = id ? sessions.find(source.entry.environment, id) : undefined
    if (!item || 'reason' in item) return fail(part, 'unclear')
    reconcile(part, item.value.entry)
  }
  function follow(source: NativeConversation, job: MailJob) {
    if (job.actor !== 'agent' || job.summaries.length || job.voices.some(outstanding)) return
    const grant = returns.get(job)
    if (!grant || current(job.sessionId) !== grant || !job.voices.some((v) => v.status === 'answered')) return
    attach(source, summarize(job), grant.owner, grant)
  }
  function refresh(source: NativeConversation, job: MailJob) {
    const before = parts(job)
      .map((p) => p.status)
      .join()
    for (const part of parts(job)) update(source, job, part)
    follow(source, job)
    if (
      parts(job)
        .map((p) => p.status)
        .join() !== before
    )
      persist(source, job)
  }
  function ready(source: NativeConversation, job: MailJob, part: Part) {
    if (!valid(source, part, job.sessionId)) {
      // Der Entzug der Freigabe hat den Auftrag schon beendet und gespeichert.
      if (part.status !== 'waiting') return false
      part.status = grants.has(part) ? 'cancelled' : 'paused'
      persist(source, job)
      return false
    }
    const id = recipient(job, part)
    if (!id) return true
    const item = sessions.find(source.entry.environment, id)
    if ('reason' in item || item.value.snapshot.phase === 'ended') {
      fail(part, 'missing')
      persist(source, job)
      return false
    }
    return !localWork(item.value)
  }
  /** Ist das Konto von Absender oder Empfänger aus, endet das Warten sofort, auch hinter einem laufenden Auftrag (D26). */
  function stopped(source: NativeConversation, job: MailJob, part: Part) {
    const id = recipient(job, part)
    const peer = id ? sessions.find(source.entry.environment, id) : undefined
    for (const { entry, snapshot } of peer && 'value' in peer ? [source, peer.value] : [source]) {
      const off = sessions.accountStop(entry.environment, snapshot.providerId, entry.cwd)
      if (!off) continue
      fail(part, off)
      persist(source, job)
      return true
    }
    return false
  }
  function launchWaiting(source: NativeConversation, job: MailJob, occupied: Set<SessionId>, count: number) {
    for (const part of parts(job)) {
      if (part.status !== 'waiting' || stopped(source, job, part)) continue
      const id = recipient(job, part)
      if (id && occupied.has(id)) continue
      if (id) occupied.add(id)
      if (count >= 2 || !ready(source, job, part)) continue
      count++
      void start(source, job, part)
    }
    return count
  }
  function pump(root: AbsolutePath) {
    const all = sessions.relations(root)
    if ('reason' in all) return
    const jobs = all.value
      .flatMap((e) => e.mail ?? [])
      .filter((job) => parts(job).some(outstanding))
      .sort((a, b) => a.created - b.created)
    const running = new Map<SessionId, number>()
    const occupied = new Set<SessionId>()
    for (const job of jobs) {
      const found = sessions.find(root, job.sessionId)
      if ('reason' in found) continue
      refresh(found.value, job)
      for (const part of parts(job).filter(active)) {
        const id = recipient(job, part)
        if (id) occupied.add(id)
        running.set(job.sessionId, (running.get(job.sessionId) ?? 0) + 1)
      }
    }
    for (const job of jobs) {
      const found = sessions.find(root, job.sessionId)
      if ('reason' in found) continue
      running.set(job.sessionId, launchWaiting(found.value, job, occupied, running.get(job.sessionId) ?? 0))
    }
  }
  function restore(root: AbsolutePath) {
    if (tracked.has(root)) return
    tracked.add(root)
    const all = sessions.relations(root)
    if ('reason' in all) return
    for (const entry of all.value)
      for (const job of entry.mail ?? []) {
        const item = sessions.find(root, job.sessionId)
        if ('value' in item) refresh(item.value, job)
      }
  }
  /** `off`: Das Konto gilt im Projekt nicht mehr. Dann nennt der Auftrag das und wartet auf „Erneut“ (D26). */
  function revoke(grant: Grant, off?: ProjectStop) {
    const { source } = grant
    for (const job of source.entry.mail ?? []) {
      let changed = false
      for (const part of parts(job)) {
        if (grants.get(part) !== grant || part.status !== 'waiting') continue
        if (off) fail(part, off)
        else part.status = 'cancelled'
        changed = true
      }
      if (changed) persist(source, job)
    }
    notify(source.snapshot.sessionId)
  }
  const subscription = sessions.overview.onChanged(schedule)
  function dispose() {
    disposed = true
    subscription.dispose()
    for (const t of timers.values()) clearTimeout(t)
    timers.clear()
  }
  function accept(source: NativeConversation, job: MailJob, owner: Owner, grant?: Grant) {
    if (grant) returns.set(job, grant)
    for (const v of job.voices) attach(source, v, owner, grant)
    publish(job)
  }
  return { attach, accept, publish, restore, dispose, revoke }
}
