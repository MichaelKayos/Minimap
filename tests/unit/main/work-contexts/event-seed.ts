/** Bestand mit zwei Ständen A und B; die Session `S1` schreibt in A (Ticket 62). */
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { eventMethods } from '@src/main/work-contexts/events'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

export const checkout = { kind: 'git', path: '/root', folder: 'f', anchor: 'g', anchorPath: '/root/.git' } as const
export const session = { environment: '/root', cwd: '/root' }
export const hash = 'a'.repeat(40)
export const S1 = '6a1f0b52-35a1-4d5e-9a3b-2f4f0b0c1a09'

/** Ein Ordner mit Git, dessen Branch `main` auf `hash` zeigt. */
const gitFiles = {
  kind: async (path: string) => (path.replace(/\\/g, '/') === '/root/.git' ? ('directory' as const) : undefined),
  readText: async (path: string) =>
    ({ '/root/.git/HEAD': 'ref: refs/heads/main\n', '/root/.git/refs/heads/main': hash + '\n' })[
      path.replace(/\\/g, '/')
    ]
}

async function made(store: WorkContextStore, projectId: string, title: string) {
  const reply = await store.create(projectId, {
    operationId: crypto.randomUUID(),
    title,
    entries: [],
    provenance: { origin: 'user' },
    template: 'feature'
  })
  if (!('value' in reply)) throw new Error('nicht angelegt')
  return reply.value.id
}

export async function seeded(sessionId = S1) {
  const store = memoryWorkContextStore()
  const bound = await store.bind(checkout)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const { projectId, checkoutId } = bound.value
  const a = await made(store, projectId, 'A')
  const b = await made(store, projectId, 'B')
  const link = { session: sessionId, instance: 'fake', account: 'local', origin: true }
  await store.attachSession(projectId, a, link)
  const events = eventMethods(store, gitFiles, async () => ({ projectId, checkoutId, facts: checkout }), Date.now)
  return { store, projectId, a, b, events, link }
}
