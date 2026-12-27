// ADR 0048: was Minimap in einem Ordner selbst laufen hat, und wie es dort endet.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Terminals } from '@src/main/terminal/terminals'
import type { AttachId } from '@src/shared/claude/claude-cli'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'
import {
  attachVia,
  disposeTerminals,
  log,
  platform,
  terminalsFor,
  window,
  type Current,
  type Scopes
} from './terminals.testutil'

let current: Current
let terminals: Terminals
let scopes: Scopes
let ptys: ReturnType<typeof fakePtyPort>

beforeEach(() => {
  ptys = fakePtyPort()
  current = { platform, port: ptys.port, log }
  ;({ terminals, scopes } = terminalsFor(() => current))
})
afterEach(() => disposeTerminals(scopes))

const size = { cols: 80, rows: 24 }
const command = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }
const inBox = (folder: string) => folder === '/box' || folder.startsWith('/box/')

describe('Eigenes in einem Ordner', () => {
  it('beendet nur die Shells darin und wartet auf ihr Ende', async () => {
    terminals.openShell(window(), 'a', size, { command, cwd: '/box/tief' })
    const inside = ptys.last()
    terminals.openShell(window(), 'b', size, { command, cwd: '/boxen' })
    expect(terminals.hasShellsIn(inBox)).toBe(true)
    let done: boolean | undefined
    const closing = terminals.closeShellsIn(inBox).then((ended) => (done = ended))
    await Promise.resolve()
    expect(done).toBeUndefined()
    inside.exit()
    await closing
    expect(done).toBe(true)
    expect(terminals.hasShellsIn(inBox)).toBe(false)
    expect(terminals.shellFolders()).toEqual(['/boxen'])
  })

  it('zählt nur die Shells darin, in denen ein Programm läuft', async () => {
    terminals.openShell(window(), 'a', size, { command, cwd: '/box' })
    ptys.last().below = undefined
    terminals.openShell(window(), 'b', size, { command, cwd: '/box' })
    terminals.openShell(window(), 'c', size, { command, cwd: '/boxen' })
    ptys.last().below = undefined
    expect(await terminals.programsIn(inBox, 1_000)).toBe(1)
  })

  it('kennt die Agenten, die dort direkt in einem Terminal laufen', async () => {
    const attach = attachVia(
      (next) => (current = next),
      () => terminals
    )
    const direct = { file: 'agy', args: [], env: {}, startMarker: null }
    await attach(platform, { id: sid('g1'), command: direct, cwd: '/box' }, size, window(), ptys.port, log)
    await attach(platform, { id: sid('g2'), command: direct, cwd: '/boxen' }, size, window(), ptys.port, log)
    expect(terminals.directTerminalsIn(inBox)).toEqual([sid('g1')])
  })

  it('belegt nur, was Minimap startete oder fortsetzte', () => {
    const own = 'aaaa1111' as AttachId
    const end = terminals.beginStart(window(), '/box', 'posix')
    expect(terminals.isStartingAt(inBox)).toBe(true)
    expect(terminals.isStartingAt((folder) => folder === '/boxen')).toBe(false)
    end({ id: sid('s1'), attachId: own })
    expect(terminals.isStartingAt(inBox)).toBe(false)
    expect(terminals.startedHere(own)).toBe(true)
    expect(terminals.startedHere('bbbb2222' as AttachId)).toBe(false)
    terminals.noteStarted('bbbb2222' as AttachId)
    expect(terminals.startedHere('bbbb2222' as AttachId)).toBe(true)
  })
})
