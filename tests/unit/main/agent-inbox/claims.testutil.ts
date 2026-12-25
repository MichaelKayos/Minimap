import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { JobAction } from '@src/shared/agent-inbox/jobs'
import { absolutePath } from '@src/shared/brands'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import {
  createInboxClaims,
  createInboxJobs,
  createInboxCoordinator,
  createInboxThreadWriter,
  type InboxClaimRow
} from '@src/main/agent-inbox'

export const live = async () => true
export const actor = 'agent:reviewer'
export const holder = 'test-channel'
export const owner = 'human:owner'
export const mailbox = { actor, holder, via: 'mailbox' as const, leaseMs: 1000, idempotencyKey: 'mailbox' }
export const auto = { actor, via: 'automatic' as const, leaseMs: 1000, idempotencyKey: 'auto' }
export function accepted<T>(result: { value: T } | { reason: string }): T {
  if ('reason' in result) throw new Error(result.reason)
  return result.value
}

/** Echter Koordinator in einem eigenen Ordner mit stellbarer Uhr für die Fristen der Ansprüche. */
export async function claimsBench() {
  const context = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'inbox-claims-'))))
  const host = inboxHost((...parts) => absolutePath(join(context, 'data', ...parts)))
  const coordinator = createInboxCoordinator({
    host,
    files,
    gitFiles,
    desktop: true,
    writer: createInboxThreadWriter(files),
    listWorktrees: async () => ({ value: '' })
  })
  const inboxId = accepted(await coordinator.resolve(context)).id
  const clock = { now: 1000 }
  const claims = () => createInboxClaims(coordinator, () => clock.now)
  const offered = async (kind: 'assignment' | 'message' = 'assignment') => {
    const post = await coordinator.publish(
      context,
      {
        inboxId,
        actor: owner,
        idempotencyKey: randomUUID(),
        to: [actor],
        body: 'Prüfen',
        kind,
        expectsResponse: true,
        references: []
      },
      live
    )
    if ('reason' in post) throw new Error(post.reason)
    const { threadId, messageId, fingerprint } = post
    return accepted(await claims().offer(context, { threadId, messageId, fingerprint, recipient: actor }))
  }
  const reserve = (row: InboxClaimRow) =>
    claims().reserve(context, { ...mailbox, deliveryId: row.deliveryId, expectedRevision: row.revision }, live)
  const ack = (
    claim: InboxClaimRow,
    phase: 'received' | 'started' | 'working' | 'completed' | 'failed',
    options: { resultId?: string | undefined; key?: string; leaseMs?: number } = {}
  ) => {
    const { resultId, leaseMs, key = phase } = options
    const { deliveryId, claimId } = claim
    return claims().acknowledge(
      context,
      { deliveryId, actor, holder, claimId: claimId!, phase, idempotencyKey: key, resultId, leaseMs },
      live
    )
  }
  async function recipient(id = 'tester') {
    const agents = join(context, '.minimap', 'agents')
    await mkdir(agents, { recursive: true })
    await writeFile(
      join(agents, id + '.md'),
      `---\nschema_version: 2\nid: ${id}\nname: Test\nprovider: mailbox\nactivation: mailbox\ncapability_profile: read-only\nallowed_targets: [human:owner]\n---\n`
    )
  }
  const change = (row: InboxClaimRow, action: JobAction, revision = row.revision) =>
    createInboxJobs(coordinator, claims(), files).change(
      context,
      { deliveryId: row.deliveryId, revision, action },
      () => true
    )
  async function dispose() {
    await coordinator.dispose()
    await rm(context, { recursive: true, force: true })
  }
  return { context, coordinator, inboxId, clock, claims, offered, reserve, ack, recipient, change, dispose }
}
export type ClaimsBench = Awaited<ReturnType<typeof claimsBench>>
