import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { describe, it, expect } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { changeMemory, initialMemory } from '@src/shared/agent-inbox/view-memory'
import { inboxViewRoutes } from '@src/main/ipc/routes/inbox-view'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'

const id = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const other = 'f5163bae-6909-43bd-bcd1-b8d667981722'
describe('Lokaler Lesestand', () => {
  it('bewahrt Einträge anderer Fenster beim Lesen, Anheften und Wechseln der Ansicht', async () => {
    const stored: Record<string, unknown> = {}
    const data = {
      ...fakeAppData(),
      read: () => ({ ok: true, value: stored }) as const,
      setKey: (_file: string, key: string, value: unknown) => {
        stored[key] = value
        return { ok: true } as const
      }
    }
    const pages = [fakePage(1), fakePage(2), fakePage(3)]
    const [first, second, third] = pages
    if (!first || !second || !third) throw new Error('Drei Fenster erforderlich')
    const path = absolutePath('/test')
    const pathOf = (page: Pick<Page, 'id'>) => (page.id === windowConnectionId(3) ? absolutePath('/anderes') : path)
    const registry = {
      environmentPages: () => pages.map((page) => ({ page, environment: { name: 'Beispiel', path: pathOf(page) } }))
    }
    const session = () => inboxViewRoutes(pathOf, registry, jsonInbox(data))
    const routes = session()
    await routes.updateView({ kind: 'read', ids: [id], read: true }, first)
    expect(second.send).toHaveBeenCalledOnce()
    expect(third.send).not.toHaveBeenCalled()
    await routes.updateView({ kind: 'read', ids: [other], read: true }, second)
    await routes.updateView({ kind: 'pin', id, pinned: true }, second)
    await routes.updateView({ kind: 'position', id, value: 156 }, first)
    const value = { ...initialMemory().preferences, compact: true, width: 360 }
    await routes.updateView({ kind: 'preferences', value }, first)
    expect(await session().viewMemory(undefined, second)).toMatchObject({
      seen: [id, other],
      pinned: [id],
      positions: { [id]: 156 },
      preferences: value
    })
    expect(await session().viewMemory(undefined, third)).toEqual(initialMemory())
    await routes.updateView({ kind: 'read', ids: [id], read: false }, second)
    expect((await session().viewMemory(undefined, first)).seen).toEqual([other])
  })
  it('ändert nur die ausgewählten Anheftungen', () => {
    const current = changeMemory(initialMemory(), { kind: 'pin', id, pinned: true })
    expect(changeMemory(current, { kind: 'pin', id, pinned: false }).pinned).toEqual([])
  })
  it('verweigert ohne aktive Umgebung das Speichern', async () => {
    const routes = inboxViewRoutes(() => undefined, {}, jsonInbox(fakeAppData()))
    expect(await routes.updateView({ kind: 'read', ids: [id], read: true }, fakePage(1))).toBe(false)
  })
})
