import type { WindowConnection as Page } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { type Terminals } from '@src/main/terminal/terminals'
import { type Current, type Scopes, disposeTerminals, log, platform, terminalsFor, window } from './terminals.testutil'
import { fakePage } from '@tests/fakes/connection'

let current: Current
let terminals: Terminals
let scopes: Scopes

beforeEach(() => {
  current = { platform, port: fakePtyPort().port, log }
  ;({ terminals, scopes } = terminalsFor(() => current))
})

afterEach(() => disposeTerminals(scopes))

describe('Was einen Worktree beim Aufräumen hält (worktree-management/18, 22)', () => {
  it('hold: der Ordner des neuen Worktrees zählt, sobald Git ihn nennt, bis der Start endet (worktree-management/18)', () => {
    const starter = { ...fakePage(window().pageId), isClosed: () => false } as unknown as Page
    const done = terminals.beginStart(starter, '/repo', 'posix', ['/ssd/worktrees'])
    expect(terminals.isStartingIn('/repo.worktrees/neu')).toBe(false)
    done.hold('/repo.worktrees/neu')
    expect(terminals.isStartingIn('/repo.worktrees/neu')).toBe(true)
    done()
    expect(terminals.isStartingIn('/repo.worktrees/neu')).toBe(false)
    done.hold('/repo.worktrees/neu')
    expect(terminals.isStartingIn('/repo.worktrees/neu')).toBe(false)
  })

  it('nennt die Startordner der Shells, die noch nicht beendet sind, aus allen Fenstern (worktree-management/22)', () => {
    const ptys = fakePtyPort()
    current = { platform, port: ptys.port, log }
    const command = { file: '/bin/zsh', args: ['-l'], env: {}, name: 'zsh' }
    terminals.openShell(window(), 'wt', { cols: 80, rows: 24 }, { command, cwd: '/repo.worktrees/wt' })
    expect(terminals.shellFolders()).toContain('/repo.worktrees/wt')
    ptys.last().exit({ code: 2 })
    expect(terminals.shellFolders()).not.toContain('/repo.worktrees/wt')
  })
})
