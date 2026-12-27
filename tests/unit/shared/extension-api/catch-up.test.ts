import { describe, expect, it, vi } from 'vitest'
import { catchUp } from '@src/shared/extension-api/catch-up'
import type { CoreEvent } from '@src/shared/contract/events'

const event = (n: number) => ({ name: 'session.ended', id: `s:${n}`, at: n, payload: {} }) as unknown as CoreEvent

describe('Nachlesen nach dem Trennen (erweiterungen/09, Hinweis aus 15)', () => {
  it('liest Seite für Seite ab dem Cursor, bis nichts mehr kommt, und gibt den neuen Cursor', async () => {
    const since = vi
      .fn()
      .mockResolvedValueOnce({ events: [event(2), event(3)], more: true })
      .mockResolvedValueOnce({ events: [event(4)], more: false })
    const seen: string[] = []
    expect(await catchUp({ since }, 's:1' as never, (e) => seen.push(e.id))).toEqual({ cursor: 's:4' })
    expect(since.mock.calls.map(([cursor]) => cursor)).toEqual(['s:1', 's:3'])
    expect(seen).toEqual(['s:2', 's:3', 's:4'])
  })

  it('ohne Neues bleibt der Cursor; ein abgelaufener heißt den Stand neu lesen', async () => {
    expect(await catchUp({ since: async () => ({ events: [], more: false }) }, 's:1' as never, vi.fn())).toEqual({
      cursor: 's:1'
    })
    expect(await catchUp({ since: async () => ({ reason: 'expired' as const }) }, 's:1' as never, vi.fn())).toEqual({
      reason: 'expired'
    })
  })
})
