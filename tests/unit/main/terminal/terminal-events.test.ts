/**
 * `terminal.ended` (erweiterungen/14): Jede PTY meldet ihr Ende einmal über den
 * Sink, mit Kennung, Art und wie es endete. Ausgabe und Eingabe sind keine
 * Ereignisse (Q34).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Terminals } from '@src/main/terminal/terminals'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakePage } from '@tests/fakes/connection'
import { recordingEvents, type RecordingEvents } from '@tests/fakes/event-sink'
import { type Current, type Scopes, disposeTerminals, pageId, platform, terminalsFor } from './terminals.testutil'

let current: Current
let terminals: Terminals
let scopes: Scopes
let events: RecordingEvents

beforeEach(() => {
  current = { platform, port: fakePtyPort().port, log: { info: () => {} } }
  events = recordingEvents()
  ;({ terminals, scopes } = terminalsFor(() => current, events))
})

afterEach(() => disposeTerminals(scopes))

const shell = { command: { file: '/bin/sh', args: [], env: {}, name: 'sh' }, cwd: '/tmp' }

describe('terminal.ended', () => {
  it('eine Shell endet: ein Ereignis mit Kennung und Art, Ausgabe und Eingabe melden nichts', () => {
    const ptys = fakePtyPort()
    current = { ...current, port: ptys.port }
    const owner = fakePage(pageId())
    terminals.openShell(owner, 'a', { cols: 80, rows: 24 }, shell)

    ptys.last().output('Ausgabe\r\n')
    terminals.write({ kind: 'shell', shellId: 'a' }, 'ls\r', owner)
    expect(events.names()).toEqual([])

    ptys.last().exit({ code: 3 })

    expect(events.events).toEqual([
      expect.objectContaining({
        name: 'terminal.ended',
        payload: { terminalId: expect.any(String), kind: 'shell', end: 'exited' }
      })
    ])
    scopes.endScopeOf(owner)
  })

  it('beendet die App das Terminal, endet es mit killed', () => {
    const ptys = fakePtyPort()
    current = { ...current, port: ptys.port }
    const owner = fakePage(pageId())
    terminals.openShell(owner, 'b', { cols: 80, rows: 24 }, shell)

    ptys.last().exit({ code: 0, killed: true })

    expect(events.events.map((event) => event.payload)).toEqual([expect.objectContaining({ end: 'killed' })])
    scopes.endScopeOf(owner)
  })
})
