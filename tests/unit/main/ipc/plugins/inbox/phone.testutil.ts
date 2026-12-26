/** Die Fähigkeiten der Inbox für das Handy über einem echten Ordner mit zwei Agenten. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createInboxAccess, createInboxThreadWriter } from '@src/main/agent-inbox'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { phoneAgents } from '@src/main/ipc/plugins/inbox/phone-agents'
import { phoneChats } from '@src/main/ipc/plugins/inbox/phone-chats'
import type { Delivery } from '@src/shared/agent-inbox/delivery'
import { absolutePath } from '@src/shared/brands'
import { claimsBench, live } from '../../../agent-inbox/claims.testutil'

type Parts = Parameters<typeof phoneChats>[0]

export async function phoneBench() {
  const { context, coordinator, inboxId, dispose } = await claimsBench()
  const folder = join(context, '.minimap', 'agents')
  await mkdir(folder, { recursive: true })
  const fileOf = (id: string) => join(folder, `${id}.md`)
  const agent = (id: string, name: string, rest = 'activation: addressed') =>
    writeFile(
      fileOf(id),
      `---\nschema_version: 2\nid: ${id}\nname: ${name}\nprovider: claude-code\n${rest}\ncapability_profile: read-only\nallowed_targets: [human:owner]\n---\nDu prüfst.\n`
    )
  await agent('reviewer', 'Reviewer')
  await agent('aus', 'Ausgeschaltet', 'activation: disabled')
  const deliveries: Delivery[] = []
  const controlled: unknown[] = []
  const profile = jsonInbox(createAppData((...parts) => absolutePath(join(context, 'data', ...parts))))
  const sources = {
    coordinator,
    model: {
      subscribe: (root: typeof context) => ({ read: createInboxScanner(files, root), dispose: () => {} }),
      reminders: { read: () => [] }
    }
  }
  const chats = phoneChats({
    ...(sources as unknown as Pick<Parts, 'coordinator' | 'model'>),
    writer: createInboxThreadWriter(files),
    delivery: {
      read: async () => ({ deliveries }),
      control: async (_root: unknown, order: unknown) => (controlled.push(order), { ok: true })
    } as unknown as Parts['delivery'],
    autopilot: undefined,
    inboxProfile: profile
  })
  const agents = phoneAgents({
    ...(sources as unknown as Pick<Parts, 'coordinator' | 'model'>),
    files,
    access: createInboxAccess(profile, coordinator)
  })
  /** Ein Agent schreibt dir. */
  async function writes(body: string, part: object = {}) {
    const sent = await coordinator.publish(
      context,
      {
        inboxId,
        actor: 'agent:reviewer',
        to: ['human:owner'],
        body,
        idempotencyKey: crypto.randomUUID(),
        kind: 'question',
        expectsResponse: true,
        references: [],
        ...part
      },
      live
    )
    if ('reason' in sent) throw new Error(sent.reason)
    return sent
  }
  return {
    root: context,
    chats,
    agents,
    agent,
    writes,
    deliveries,
    controlled,
    dispose,
    textOf: (id: string) => readFile(fileOf(id), 'utf8')
  }
}
