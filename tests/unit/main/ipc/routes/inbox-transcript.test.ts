// Das Transkript einer Zustellung: nur Sessions dieser Umgebung, und was die Unterhaltung bei einem Lesefehler bekommt.
import { afterEach, expect, it, vi } from 'vitest'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { inbox } from '@src/shared/contract/inbox'
import type { HistoryEntry } from '@src/shared/session'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { HistoryRead } from '@src/main/ports/agent-session-data'
import { routeInbox } from '@src/main/ipc/routes/inbox'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const id = '00000000-0000-4000-8000-000000000001' as SessionId
const history: HistoryEntry[] = [{ kind: 'message', role: 'user', text: 'Prüfe die Navigation.' }]
type Args = Parameters<typeof routeInbox>
const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function setup(readHistory: () => Promise<HistoryRead>, owned = true) {
  let path = absolutePath('/repo')
  const scopes = createConnectionScopes(vi.fn())
  const sender = fakePage(1)
  cleanups.push(() => scopes.endScopeOf(sender))
  const delivery = { subscribe: () => ({ dispose: vi.fn() }), ownsSession: async () => owned }
  const routes = routeHarness<Page>((router) =>
    routeInbox(
      router,
      { reminders: {} } as unknown as Args[1],
      { environmentOf: () => ({ path }) } as unknown as Args[2],
      scopes.scopeOf,
      delivery as unknown as Args[4],
      undefined,
      undefined,
      undefined,
      readHistory
    )
  )
  return {
    read: () => routes.call(inbox.transcript, id, sender),
    leaveOnOwnership() {
      delivery.ownsSession = async () => {
        path = absolutePath('/anders')
        return true
      }
    }
  }
}

it('liefert den Verlauf, ohne lesbares Transkript einen leeren', async () => {
  expect(await setup(async () => ({ value: history })).read()).toEqual({ ok: true, history })
  expect(await setup(async () => ({ reason: 'missing' })).read()).toEqual({ ok: true, history: [] })
})

it('nennt einen Fehler beim Lesen nicht verfügbar', async () => {
  const { read } = setup(async () => Promise.reject(new Error('gesperrt')))
  expect(await read()).toEqual({ reason: 'unavailable' })
})

it('liest nichts für eine fremde Session oder nach einem Wechsel der Umgebung', async () => {
  const readHistory = vi.fn(async () => ({ value: history }))
  expect(await setup(readHistory, false).read()).toEqual({ reason: 'missing' })
  const moved = setup(readHistory)
  moved.leaveOnOwnership()
  expect(await moved.read()).toEqual({ reason: 'missing' })
  expect(readHistory).not.toHaveBeenCalled()
})
