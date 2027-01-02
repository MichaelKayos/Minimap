import type { NativeFolders } from '../ports/native-folders'
/** Ein neues Gespräch erst öffnen, wenn der Kern den Start festgehalten hat. */
import { randomUUID } from 'node:crypto'
import { parse } from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { nativeSessionId } from '../../shared/sessions/native-values'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import { uncertainStart } from './native-commands'
import type { sessionDrafts } from './session-drafts'
import type { Registry } from './native-registry'
import type { NativeEntry, NativeSeed } from './native-store'
import type { SessionService } from './session-service'

import type { SessionOwnership, WriterLease } from '../providers'
type Reply = NativeReply<NativeEntry['conversation']>
type BoundStart = (
  ticket: Reservation,
  root: AbsolutePath,
  cwd: AbsolutePath,
  folder: string,
  provider: NativeAgentProvider,
  seed?: NativeSeed
) => Promise<Reply>
export function linkedStart(ownership: SessionOwnership, open: BoundStart) {
  return (root: AbsolutePath, cwd: AbsolutePath, folder: string, provider: NativeAgentProvider, seed?: NativeSeed) =>
    reserveNative(ownership, (ticket) => open(ticket, root, cwd, folder, provider, seed))
}
export type FirstTurn =
  | true
  | {
      composer: string
      revision?: string | undefined
      restore?: boolean | undefined
      owner?: {
        remember(snapshot: NativeSnapshot, digest: string): void
        reclaim(snapshot: NativeSnapshot, digest: string): boolean
      }
    }
interface Reservation {
  id: NativeSnapshot['sessionId']
  firstTurn?: FirstTurn | undefined
  starter?: import('../ports/starter-access').StarterOrigin | undefined
  request?: string | undefined
  writer: WriterLease
}

/** Vor dem ersten Warten reservieren. Nur ein angehängter Chat übernimmt die Reservierung. */
export async function reserveNative(
  ownership: SessionOwnership,
  open: (ticket: Reservation) => Promise<Reply>,
  request?: string
): Promise<Reply> {
  const id = parse(nativeSessionId, randomUUID())
  const writer = ownership.reserve(id, 'native')
  if (!writer) return { reason: 'busy' }
  let attached = false
  try {
    const result = await open({ id, writer, request })
    // Beim Neuladen gehört der vorbereitete Chat weiterhin seinem ursprünglichen Schreiber.
    attached = 'value' in result && result.value.snapshot.sessionId === id
    return result
  } finally {
    if (!attached) writer.release(true)
  }
}
interface Opening {
  folder: string
  prepare: ReturnType<typeof sessionDrafts>['prepare']
  ticket: Reservation
  service: Pick<SessionService, 'commands'> | undefined
  root: AbsolutePath
  cwd: AbsolutePath
  provider: NativeAgentProvider
  accountId: NativeSnapshot['accountId']
  parent: NativeSeed['parentLink']
  all: Registry
  refusal(): Extract<Reply, { reason: string }> | undefined
  abandon(provider: NativeAgentProvider, snapshot: NativeSnapshot): Promise<void>
  register(snapshot: NativeSnapshot): Promise<Reply>
}

export async function openRegistered({
  folder,
  prepare,
  ticket: { id, writer, request, starter, firstTurn },
  service,
  root,
  cwd,
  provider,
  accountId,
  parent,
  all,
  refusal,
  abandon,
  register
}: Opening): Promise<Reply> {
  const preparation = prepare(firstTurn, { root, cwd, folder, providerId: provider.id, accountId })
  if (preparation?.previous) return { value: preparation.previous }
  const start = service?.commands.begin({
    handle: id,
    provider: provider.id,
    account: accountId,
    kind: 'native',
    holder: 'core',
    own: true,
    place: { environment: root, cwd },
    origin: {
      source: 'app',
      ...(typeof firstTurn === 'object' && {
        composer: firstTurn.composer,
        ...(firstTurn.revision && { composerRevision: firstTurn.revision })
      }),
      ...(firstTurn && { firstTurn: 'prepared' as const }),
      ...starter,
      ...(parent?.kind === 'automation' && { starter: 'automation', starterRef: parent.id }),
      ...(request && { request }),
      ...(parent && { parent: parent.sessionId })
    }
  })
  if (start && !('id' in start)) return start
  async function launch(): Promise<Reply> {
    const denied = refusal()
    if (denied) return denied
    const reply = await provider.open({ sessionId: id, accountId, cwd }, (event) => all.get(id)?.receive(event))
    if ('reason' in reply) return reply
    const snapshot = reply.value
    const late = refusal()
    if (late || snapshot.accountId !== accountId || snapshot.sessionId !== id || snapshot.providerId !== provider.id) {
      await abandon(provider, snapshot)
      return late ?? { reason: 'wrong-session' }
    }
    return register(snapshot)
  }
  let result: Reply
  try {
    result = await launch()
  } catch (error) {
    writer.release(true)
    start?.uncertain()
    throw error
  }
  if ('reason' in result) {
    if (!firstTurn && uncertainStart(result.reason)) {
      writer.release(true)
      start?.uncertain()
    } else service?.commands.remove(id)
  } else preparation?.remember?.(result.value.snapshot)
  return result
}

export function openInFolder(
  ownership: SessionOwnership,
  folders: NativeFolders,
  open: BoundStart,
  root: AbsolutePath,
  provider: NativeAgentProvider,
  key?: string,
  request?: string,
  starter?: import('../ports/starter-access').StarterOrigin,
  firstTurn?: FirstTurn
) {
  return reserveNative(
    ownership,
    async (ticket) => {
      const claim = await folders.claim(root, key, false)
      if ('reason' in claim) return claim
      try {
        return await open({ ...ticket, starter, firstTurn }, root, claim.value.path, claim.value.key, provider)
      } finally {
        claim.value.dispose()
      }
    },
    request
  )
}
