// Der eine Weg hinein (terminal/76, ADR 0026 Q40): Schreiben, Größe und Schließen jeder Art von Terminal werden
// Ereignisse für `nextAccess` mit dem Fenster, das fragt. Was daraus an der PTY folgt, prüfen terminals*.test.ts.
import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { terminalControl, type TerminalTarget } from '@src/main/terminal/terminal-control'
import { terminalIdOf } from '@src/main/terminal/terminal-ids'
import type { AccessEvent } from '@src/shared/sessions/session-access'
import { noTerminals, type Lifecycle, type LifecycleEvent } from '@src/shared/terminal/terminal-lifecycle'
import { fakePage, wid } from '@tests/fakes/connection'

/** Ein Lebenszyklus mit einer Session auf PTY 1, einem Start auf PTY 2, einer Shell auf 3 und einem Agenten auf 4. */
const known: Lifecycle = {
  ...noTerminals,
  attached: { s: { sessionId: sid('s'), pty: 1, owner: wid(4), started: true } },
  starts: { 2: { requestId: 7, owner: wid(4), started: true } },
  shells: { 3: { shellId: 'a', owner: wid(4), started: true }, 4: { shellId: 'agent-1', owner: wid(4), started: true } }
}

function control(attached?: string) {
  const access: AccessEvent[] = []
  const lifecycle: LifecycleEvent[] = []
  const way = terminalControl(
    (event) => (access.push(event), []),
    (event) => lifecycle.push(event),
    () => attached,
    () => known
  )
  return { way, access, lifecycle }
}

const owner = fakePage(4)
const size = { cols: 100, rows: 30 }

describe('terminalControl', () => {
  it('schreibt und ändert die Größe jeder Art mit dem Fenster, das fragt', () => {
    const { way, lifecycle } = control()
    const targets: TerminalTarget[] = [
      { kind: 'session', sessionId: sid('s') },
      { kind: 'shell', shellId: 'a', connection: 'c1' },
      { kind: 'start', requestId: 7 }
    ]
    for (const target of targets) {
      way.write(target, 'x', owner)
      way.resize(target, size, owner)
    }
    expect(lifecycle).toEqual([
      { type: 'write', sessionId: sid('s'), owner: owner.id, data: 'x' },
      { type: 'resize', sessionId: sid('s'), owner: owner.id, size },
      { type: 'shell-write', owner: owner.id, shellId: 'a', data: 'x', connection: 'c1' },
      { type: 'shell-resize', owner: owner.id, shellId: 'a', size, connection: 'c1' },
      { type: 'start-write', owner: owner.id, requestId: 7, data: 'x' },
      { type: 'start-resize', owner: owner.id, requestId: 7, size }
    ])
  })

  // terminal/77: Die Routen nennen nur die Kennung; Art und Schlüssel liest der Kern aus dem Lebenszyklus.
  it('findet über die Kennung jede Art und ihren Schlüssel', () => {
    const { way, lifecycle } = control()
    for (const pty of [1, 2, 3]) way.write({ terminalId: terminalIdOf(pty), connection: 'c1' }, 'x', owner)
    way.resize({ terminalId: terminalIdOf(3), connection: 'c1' }, size, owner)
    expect(lifecycle).toEqual([
      { type: 'write', sessionId: sid('s'), owner: owner.id, data: 'x' },
      { type: 'start-write', owner: owner.id, requestId: 7, data: 'x' },
      { type: 'shell-write', owner: owner.id, shellId: 'a', data: 'x', connection: 'c1' },
      { type: 'shell-resize', owner: owner.id, shellId: 'a', size, connection: 'c1' }
    ])
  })

  it('übergeht eine Kennung, die der Lebenszyklus nicht kennt', () => {
    const { way, lifecycle, access } = control()
    way.write({ terminalId: terminalIdOf(99) }, 'x', owner)
    way.resize({ terminalId: terminalIdOf(99) }, size, owner)
    way.ack({ terminalId: terminalIdOf(99) }, 5, owner)
    way.close({ terminalId: terminalIdOf(99) }, owner)
    expect([...lifecycle, ...access]).toEqual([])
  })

  // terminal/78: Die Quittung gilt für jede Art (ADR 0026 Q38).
  it('quittiert jede Art mit dem Fenster, das fragt; die Shell eines Agenten nur mit Verbindung', () => {
    const { way, lifecycle } = control()
    way.ack({ terminalId: terminalIdOf(1), connection: 'c0' }, 5, owner)
    way.ack({ terminalId: terminalIdOf(2) }, 5, owner)
    way.ack({ terminalId: terminalIdOf(3), connection: 'c1' }, 5, owner)
    way.ack({ terminalId: terminalIdOf(4) }, 5, owner)
    way.write({ terminalId: terminalIdOf(4) }, 'x', owner)
    way.write({ terminalId: terminalIdOf(4), connection: 'c2' }, 'y', owner)
    expect(lifecycle).toEqual([
      { type: 'ack', sessionId: sid('s'), owner: owner.id, chars: 5, connection: 'c0' },
      { type: 'start-ack', owner: owner.id, requestId: 7, chars: 5 },
      { type: 'shell-ack', owner: owner.id, shellId: 'a', chars: 5, connection: 'c1' },
      { type: 'shell-write', owner: owner.id, shellId: 'agent-1', data: 'y', connection: 'c2' }
    ])
  })

  it('schließt über die Kennung jede Art; bei einer Session nur die eigene Verbindung', () => {
    const { way, lifecycle, access } = control('c1')
    way.close({ terminalId: terminalIdOf(3) }, owner)
    way.close({ terminalId: terminalIdOf(2) }, owner)
    way.close({ terminalId: terminalIdOf(1), connection: 'c1' }, owner)
    expect(access).toEqual([{ type: 'attach-cancel', sessionId: sid('s'), owner: owner.id, connection: 'c1' }])
    expect(lifecycle).toEqual([
      { type: 'shell-close', owner: owner.id, shellId: 'a' },
      { type: 'start-close', owner: owner.id, requestId: 7 },
      { type: 'detach', sessionId: sid('s'), owner: owner.id }
    ])
  })

  it('schließt Shell und Start-Terminal und baut das Terminal einer Session ab', () => {
    const { way, lifecycle, access } = control()
    way.close({ kind: 'shell', shellId: 'a' }, owner)
    way.close({ kind: 'start', requestId: 7 }, owner)
    way.close({ kind: 'session', sessionId: sid('alt') }, owner, sid('neu'))
    expect(access).toEqual([])
    expect(lifecycle).toEqual([
      { type: 'shell-close', owner: owner.id, shellId: 'a' },
      { type: 'start-close', owner: owner.id, requestId: 7 },
      { type: 'detach', sessionId: sid('alt'), owner: owner.id, movedTo: sid('neu') }
    ])
  })

  it('bricht mit Verbindung das Anhängen ab und baut nur die eigene Verbindung ab', () => {
    const other = control('andere')
    other.way.close({ kind: 'session', sessionId: sid('s'), connection: 'c1' }, owner)
    expect(other.access).toEqual([{ type: 'attach-cancel', sessionId: sid('s'), owner: owner.id, connection: 'c1' }])
    expect(other.lifecycle).toEqual([])

    const own = control('c1')
    own.way.close({ kind: 'session', sessionId: sid('s'), connection: 'c1' }, owner)
    expect(own.lifecycle).toEqual([{ type: 'detach', sessionId: sid('s'), owner: owner.id }])
  })
})
