import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { EventSink } from '@src/main/ports/event-sink'
import { vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AttachTarget } from '@src/main/terminal/terminal-runtime'
import { createTerminals, type Terminals } from '@src/main/terminal/terminals'
import type { PtyPort } from '@src/main/ports/pty'
import type { Logger } from '@src/main/ports/logger'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { AttachSessionResult } from '@src/shared/terminal'
import { fakePage, type FakePage } from '@tests/fakes/connection'

// Gemeinsamer Aufbau der Tests von createTerminals (terminals*.test.ts).

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
export const pageId = (): number => ++lastPageId

export const platform: Pick<HostPlatform, 'claudeTerminal'> = {
  claudeTerminal: () => ({ file: 'claude', args: [], env: {}, startMarker: null })
}

/** Die Ergebnisse von `attachTerminal`. */
export const attached: AttachSessionResult = { ok: true, attached: true }
export const notAttached: AttachSessionResult = { ok: true, attached: false }
/** Das Protokoll, das die Route sonst reicht. */
export const log = { error: vi.fn(), info: vi.fn() }

/** Plattform, Port und Protokoll des Falls; die Testdatei hält den Wert, weil Fälle ihn neu setzen. */
export type Current = { platform: typeof platform; port: PtyPort; log: Pick<Logger, 'info'> }
export type Scopes = ReturnType<typeof createConnectionScopes>

const usedPorts = new Set<PtyPort>()

/** Die Terminals eines Falls: Sie nehmen Plattform, Port und Protokoll von `currentOf` zur Zeit des Aufrufs. */
export function terminalsFor(
  currentOf: () => Current,
  events?: Pick<EventSink, 'publish'>
): { terminals: Terminals; scopes: Scopes } {
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    attachSession: ({ attachId }) => currentOf().platform.claudeTerminal(['attach', attachId!]),
    pty: {
      ...currentOf().port,
      spawn(request) {
        usedPorts.add(currentOf().port)
        return currentOf().port.spawn(request)
      }
    },
    log: { info: (...args) => currentOf().log.info(...args) },
    scopeOf: scopes.scopeOf,
    events
  })
  return { terminals, scopes }
}

/** Räumt nach einem Fall auf: Ports herunterfahren, Bereiche beenden. */
export function disposeTerminals(scopes: Scopes): void {
  for (const port of usedPorts) port.shutdown()
  usedPorts.clear()
  scopes.dispose()
}

/** `attachTerminal` mit der Attrappe des Falls; Plattform, Protokoll und Bereiche hat das Objekt schon. */
export function attachVia(setCurrent: (next: Current) => void, terminalsOf: () => Terminals) {
  return function attachTerminal(
    withPlatform: typeof platform,
    session: AttachTarget,
    size: { cols: number; rows: number },
    owner: Page,
    port: PtyPort,
    withLog: Pick<Logger, 'info'>
  ): Promise<AttachSessionResult> {
    setCurrent({ platform: withPlatform, port, log: withLog })
    return terminalsOf().attachSession(session.id, size, owner, {
      lookUp: async () => session.attachId,
      check: async () => session
    })
  }
}

/** Lässt laufen, was schon bereit ist. */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

export function window(): FakePage {
  return fakePage(pageId())
}
