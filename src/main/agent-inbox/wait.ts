import type { FileWatcher } from '../ports/file-watcher'
import type { InboxScan } from './scan'
import { createInboxScanner } from './scan'
import { authenticate, missing, unauthorized, unavailable, type Session } from './mcp-scope'
import type { ArgumentsOf } from './mcp-tools'
import { inboxWatchRule } from './watch-rule'

const expired = { reason: 'expired' } as const
type Wake = () => void
type Watch = (wake: Wake) => () => void

/** Keine Wiederholung per Uhr. Während eines Lesens reicht ein einziges vorgemerktes Ereignis. */
export async function waitForEvent<T>(
  remaining: number,
  signal: AbortSignal | undefined,
  subscribe: Watch,
  check: () => Promise<T | undefined>
) {
  if (signal?.aborted) return unavailable
  if (remaining <= 0) return expired
  return new Promise<T | typeof expired | typeof unavailable>((resolve) => {
    let pending = false,
      reading = false,
      done = false
    const abort = () => finish(unavailable)
    const timer = setTimeout(() => finish(expired), remaining)
    let stop: Wake = () => undefined
    function finish(result: T | typeof expired | typeof unavailable) {
      if (done) return
      done = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      stop()
      resolve(result)
    }
    function wake() {
      if (done) return
      if (reading) {
        pending = true
        return
      }
      reading = true
      pending = false
      void check()
        .then((result) => {
          reading = false
          if (result !== undefined) finish(result)
          else if (pending) wake()
        })
        .catch(abort)
    }
    signal?.addEventListener('abort', abort, { once: true })
    try {
      stop = subscribe(wake)
      wake()
    } catch {
      abort()
    }
  })
}

/** Lief die Nachricht in einem Bündel mit, steht die Antwort an dessen führender Nachricht. */
async function bundledResponse({ peer, parts }: Session, scan: InboxScan, actor: string, id: string) {
  const claims = await parts.claims.list(peer.context)
  if ('reason' in claims) return
  const leads = new Map(claims.value.map((row) => [row.deliveryId, row]))
  for (const row of claims.value) {
    const lead = row.messageId === id && row.bundle ? leads.get(row.bundle) : undefined
    if (!lead || lead.claimId !== row.claimId) continue
    const thread = scan.threads.find((t) => t.id === row.threadId)
    const reply = thread?.messages.find(
      (m) =>
        (m.kind === 'response' || m.kind === 'decision') &&
        m.replyTo === lead.messageId &&
        m.from === row.recipient &&
        m.to.includes(actor)
    )
    if (thread && reply) return { value: { message_id: reply.id, thread_id: thread.id } }
  }
}

function response(scan: InboxScan, actor: string, id: string) {
  const thread = scan.threads.find(
    (t) => t.participants.includes(actor) && t.messages.some((m) => m.id === id && m.from === actor)
  )
  const parent = thread?.messages.find((m) => m.id === id)
  if (!thread || !parent) return missing
  const reply = thread.messages.find(
    (m) =>
      (m.kind === 'response' || m.kind === 'decision') &&
      m.replyTo === id &&
      m.to.includes(actor) &&
      parent.to.includes(m.from)
  )
  if (reply) return { value: { message_id: reply.id, thread_id: thread.id } }
}

function listen(session: Session, watcher: FileWatcher, wake: Wake) {
  const { parts, peer } = session
  const watch = watcher.watch(peer.root, inboxWatchRule, wake)
  const stop = parts.access.onChange(peer.id, wake)
  return () => {
    stop()
    watch.close()
  }
}

export async function waitForReply(session: Session, args: ArgumentsOf<'wait_for_reply'>, started: number) {
  const { peer, grant, parts, actor } = session
  const deadline = Math.min(started + args.timeout_ms, grant.requested.until ?? Number.MAX_SAFE_INTEGER)
  if (deadline <= Date.now()) return expired
  if (peer.signal?.aborted) return unavailable
  const immediate =
    response(session.scan, actor, args.parent_id) ??
    (await bundledResponse(session, session.scan, actor, args.parent_id))
  if (immediate) return immediate
  const watcher = parts.watcher
  if (!watcher) return unavailable
  return waitForEvent(
    deadline - Date.now(),
    peer.signal,
    (wake) => listen(session, watcher, wake),
    async () => {
      if (!session.permits('read')) return { reason: 'revoked' } as const
      const scan = await createInboxScanner(parts.files, peer.root)()
      if (!scan.complete) return unavailable
      const root = await parts.coordinator.resolve(peer.context)
      if ('reason' in root || root.value.id !== peer.id || root.value.checkout !== peer.checkout) return unavailable
      const current = authenticate(parts, peer, scan)
      if ('reason' in current) return current
      if (current.value.grant.generation !== grant.generation) return unauthorized
      if (Date.now() >= deadline) return expired
      return response(scan, actor, args.parent_id) ?? bundledResponse(session, scan, actor, args.parent_id)
    }
  )
}
