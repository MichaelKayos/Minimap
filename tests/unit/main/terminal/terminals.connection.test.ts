// Besitz nach Verbindung (architecture/112, K3): Shells gehören der Kennung der Verbindung, nicht der Nummer der
// Seite. Sie überstehen das Neuladen ihres Fensters (terminal/48), enden mit ihm ohne Gnadenfrist und hängen sich
// nach dem Schließen an keine Verbindung derselben Kennung mehr.
import { describe, expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createTerminals } from '@src/main/terminal/terminals'
import type { WindowConnection } from '@src/main/ports/connection'
import { fakePage, wid, type FakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'

const SIZE = { cols: 80, rows: 24 }
const command = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }

function harness() {
  const scopes = createConnectionScopes(vi.fn())
  const ptys = fakePtyPort()
  const terminals = createTerminals({
    attachSession: () => ({ ...command, startMarker: null }),
    pty: ptys.port,
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const openShell = (owner: WindowConnection, shellId: string) =>
    terminals.openShell(owner, shellId, SIZE, { command, cwd: '/projekt' })
  const steer = (owner: WindowConnection, shellId: string) => {
    terminals.write({ kind: 'shell', shellId }, 'x', owner)
    terminals.resize({ kind: 'shell', shellId }, { cols: 120, rows: 40 }, owner)
  }
  return { scopes, ptys, terminals, openShell, steer }
}

/** Dieselbe Seite, aber eine andere Verbindung: Nur die Kennung entscheidet über den Besitz. */
function samePageOtherConnection(page: FakePage): WindowConnection {
  return { ...page, id: wid(page.pageId + 1000) }
}

describe('Besitz von Shells nach Verbindung (architecture/112)', () => {
  it('eine Verbindung mit derselben Seitennummer, aber anderer Kennung, sieht und steuert die Shell nicht', () => {
    const { ptys, terminals, openShell, steer, scopes } = harness()
    const owner = fakePage(1)
    openShell(owner, 'r')
    const pty = ptys.last()
    const other = samePageOtherConnection(owner)
    steer(other, 'r')
    terminals.close({ kind: 'shell', shellId: 'r' }, other)
    expect(pty.written).toEqual([])
    expect(pty.resized).toEqual([])
    expect(pty.kills).toEqual([])
    expect(terminals.shellsOf(other)).toEqual([])
    expect(terminals.shellsOf(owner)).toHaveLength(1)
    scopes.endScopeOf(owner)
  })

  it('ein zweites Fenster sieht und steuert die Shell des ersten nicht', () => {
    const { ptys, terminals, openShell, steer, scopes } = harness()
    const first = fakePage(1)
    const second = fakePage(2)
    openShell(first, 'r')
    const pty = ptys.last()
    steer(second, 'r')
    terminals.close({ kind: 'shell', shellId: 'r' }, second)
    expect(pty.written).toEqual([])
    expect(pty.kills).toEqual([])
    expect(terminals.shellsOf(second)).toEqual([])
    // Öffnet das zweite Fenster eine Shell gleichen Namens, bekommt es eine eigene.
    openShell(second, 'r')
    expect(ptys.spawned).toHaveLength(2)
    steer(first, 'r')
    expect(pty.written).toEqual(['x'])
    expect(ptys.last().written).toEqual([])
    scopes.endScopeOf(first)
    scopes.endScopeOf(second)
  })

  it('eine neue Hülle mit derselben Kennung ist derselbe Besitzer', () => {
    const { ptys, openShell, steer, scopes } = harness()
    const owner = fakePage(1)
    openShell(owner, 'r')
    steer({ ...owner }, 'r')
    expect(ptys.last().written).toEqual(['x'])
    scopes.endScopeOf(owner)
  })

  it('übergibt die Shell beim Neuladen an den neuen Bereich derselben Verbindung und beendet sie beim Schließen sofort', () => {
    const { ptys, terminals, openShell, steer, scopes } = harness()
    const owner = fakePage(1)
    openShell(owner, 'r')
    const pty = ptys.last()
    scopes.endScopeOf(owner, 'reload')
    expect(pty.kills).toEqual([])
    expect(terminals.shellsOf(owner)).toHaveLength(1)
    // Die neue Seite meldet sich unter derselben Kennung wieder: dieselbe PTY, kein zweiter Prozess.
    openShell(owner, 'r')
    expect(ptys.spawned).toEqual([pty])
    steer(owner, 'r')
    expect(pty.written).toEqual(['x'])
    // Schließt das Fenster danach, endet die Shell ohne Gnadenfrist.
    scopes.endScopeOf(owner)
    expect(pty.kills).not.toEqual([])
  })

  it('nach dem Schließen hängt sich dieselbe Kennung an keine alte Shell, auch solange sie noch endet', () => {
    const { ptys, terminals, openShell, steer, scopes } = harness()
    const owner = fakePage(1)
    openShell(owner, 'r')
    const old = ptys.last()
    scopes.endScopeOf(owner)
    expect(old.kills).not.toEqual([])
    const again = fakePage(1)
    expect(terminals.shellsOf(again)).toEqual([])
    openShell(again, 'r')
    steer(again, 'r')
    expect(old.written).toEqual([])
    old.exit({ killed: true })
    openShell(again, 'r')
    steer(again, 'r')
    expect(old.written).toEqual([])
    expect(ptys.spawned.at(-1)).not.toBe(old)
    scopes.endScopeOf(again)
  })
})
