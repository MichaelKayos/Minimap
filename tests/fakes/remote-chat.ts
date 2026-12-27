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
    starts: { projects: () => [], offer: async () => undefined, start: async () => ({ reason: 'closed' }) },
    pulls: {
      available: () => false,
      list: async () => ({ rows: [], projects: [] }),
      read: async () => undefined,
      sessions: async () => undefined
    },
    watch: () => ({ dispose: () => {} }),
    ...part
  }
}
