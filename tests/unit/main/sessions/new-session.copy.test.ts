import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession, type NewSessionDependencies } from '@src/main/sessions/new-session'
import type { CopyNote } from '@src/shared/session-progress'
import { sid } from '@tests/fakes/session-id'
import { dependencies, folder, noWorktrees, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { fakePage } from '@tests/fakes/connection'

/** Kopieren beim Anlegen ehrlich zeigen (worktree-management/25): was der Start dem Aufbau meldet. */
describe('Start im neuen Worktree: was kopiert wurde (worktree-management/25)', () => {
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
  const ticket = '.scratch/board/issues/12-karte.md'
  type Worktrees = NewSessionDependencies['worktrees']

  /** Startet in einem neuen Worktree, den `create` „anlegt“, und sammelt die Meldungen zum Kopieren. */
  async function startWith(
    created: Partial<Awaited<ReturnType<Worktrees['create']>>>,
    prepare: Worktrees['prepare'] = async () => ({ ok: true })
  ) {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const notes: CopyNote[] = []
    const create = async () => ({ path, branch: 'minimap/board/12-karte', base: 'main', ...created })
    const base = dependencies(vi.fn(), lookup)
    try {
      const result = await startNewSession(
        { ...base, worktrees: { ...noWorktrees(), rootsOf: () => [path], create, prepare } },
        folder,
        { folder: '' },
        owner,
        () => {},
        vi.fn(started),
        { kind: 'new', base: 'main', ticket, short: 'x' },
        () => {},
        undefined,
        (note) => notes.push(note)
      )
      return { result, notes }
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  }

  /** Eine Vorbereitung, die ohne Treffer in .worktreeinclude „Nichts zu kopieren“ meldet. */
  const nothingToCopy: Worktrees['prepare'] = async (_environment, _path, _worktree, report) => {
    report.phase('copying')
    report.nothing?.()
    return { ok: true }
  }

  it('ließ sich die Ticket-Datei nicht kopieren, meldet der Start das und startet trotzdem', async () => {
    const { result, notes } = await startWith({ ticket: { path: ticket, copied: false } })
    expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
    expect(notes).toEqual([{ notCopied: ticket }])
  })

  it('ohne Treffer in .worktreeinclude: „Nichts zu kopieren“', async () => {
    const { notes } = await startWith({}, nothingToCopy)
    expect(notes).toEqual(['nothing'])
  })

  it('„Nichts zu kopieren“ spricht nur für .worktreeinclude, auch wenn die Ticket-Datei mitkam', async () => {
    const { notes } = await startWith({ ticket: { path: ticket, copied: true } }, nothingToCopy)
    expect(notes).toEqual(['nothing'])
  })

  it('beides: die nicht kopierte Ticket-Datei zuerst, dann „Nichts zu kopieren“', async () => {
    const { notes } = await startWith({ ticket: { path: ticket, copied: false } }, nothingToCopy)
    expect(notes).toEqual([{ notCopied: ticket }, 'nothing'])
  })
})
