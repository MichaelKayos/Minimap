import type { RemoteChat } from '@src/main/ports/remote-control'

/** Ein Rechner ohne Sessions, der nichts annimmt und keine Pull Requests anbietet; `part` ersetzt einzelne Teile. */
export function fakeRemoteChat(part: Partial<RemoteChat> = {}): RemoteChat {
  return {
    id: 'chat',
    current: () => true,
    list: async () => [],
    read: async () => undefined,
    earlier: async () => undefined,
    send: async () => ({ reason: 'gone' }),
    act: async () => ({ reason: 'gone' }),
    projects: { list: () => [], open: async () => ({ reason: 'missing' }) },
    starts: { projects: () => [], offer: async () => undefined, start: async () => ({ reason: 'closed' }) },
    ideas: { place: async () => ({ reason: 'gone' }), publish: async () => ({ reason: 'gone' }) },
    pulls: {
      available: () => false,
      list: async () => ({ rows: [], branches: [], projects: [] }),
      waiting: async () => ({ pulls: [], red: [] }),
      read: async () => undefined,
      sessions: async () => undefined,
      sync: async () => ({}),
      hand: async () => ({ reason: 'missing' })
    },
    inbox: {
      available: () => false,
      list: async () => ({ rows: [], projects: [] }),
      read: async () => undefined,
      act: async () => ({ reason: 'missing' })
    },
    agents: {
      available: () => false,
      list: async () => [],
      read: async () => undefined,
      order: async () => ({ reason: 'missing' })
    },
    watch: () => ({ dispose: () => {} }),
    ...part
  }
}
