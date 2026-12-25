// ADR 0048, Entscheidung 9: was an einer Sandbox eine Änderung ist, mit Git als Attrappe.
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { FolderData } from '@src/main/ports/folder-data'
import type { SandboxGitRefusal, SandboxGitState } from '@src/main/ports/sandbox-git'
import { createSandboxChanges } from '@src/main/sandbox'
import { absolutePath } from '@src/shared/brands'
import { CLEAN_STATE, FAKE_COMMIT, fakeSandboxGit } from '@tests/fakes/sandbox-git'

const path = absolutePath('/sandboxes/sandbox-abc234')
const marker = { version: 1 as const, id: 'abc234', createdAt: 1, profile: 'profil', firstCommit: FAKE_COMMIT }
const worktree = `${path}.worktrees/idee`

interface Situation {
  state?: SandboxGitState | SandboxGitRefusal
  known?: boolean
  /** Der Ordner liegt noch da. */
  there?: boolean
  drafts?: Awaited<ReturnType<FolderData['unsaved']>>
}

function changesWith({ state = CLEAN_STATE, known = true, there = true, drafts = 0 }: Situation = {}) {
  const log = { error: vi.fn() }
  const git = { state: vi.fn(fakeSandboxGit({ state }).state) }
  const markerOf = async () => (known ? marker : undefined)
  const unsaved = vi.fn(async () => drafts)
  const folders = { has: async () => there }
  return { changesOf: createSandboxChanges({ git, folders, markerOf, unsaved, log }), git, log, unsaved }
}

const none = { commits: 0, stashes: 0, files: 0, drafts: 0, worktrees: 0, total: 0 }

describe('Änderungen einer Sandbox', () => {
  it('hat gleich nach dem Anlegen keine und misst am ersten Commit der Markierung', async () => {
    const { changesOf, git } = changesWith()
    expect(await changesOf(path)).toEqual(none)
    expect(git.state).toHaveBeenCalledExactlyOnceWith(path, {
      firstCommit: FAKE_COMMIT,
      excluded: ['.minimap/sandbox.json']
    })
  })

  it.each<[string, Partial<SandboxGitState>, object]>([
    ['ein Commit nach dem ersten', { commits: 1 }, { commits: 1, total: 1 }],
    ['nicht committete Dateien', { files: 2 }, { files: 2, total: 2 }],
    ['ein Worktree', { worktrees: [worktree] }, { worktrees: 1, total: 1 }],
    ['ein Stash', { stashes: 1 }, { stashes: 1, total: 1 }],
    [
      'alles zugleich',
      { commits: 1, files: 2, worktrees: [worktree] },
      { commits: 1, files: 2, worktrees: 1, total: 4 }
    ]
  ])('zählt einzeln und zusammen: %s', async (_name, state, expected) => {
    const { changesOf } = changesWith({ state: { ...CLEAN_STATE, ...state } })
    expect(await changesOf(path)).toEqual({ ...none, ...expected })
  })

  it('zählt Text, den nur Minimap hält, in der Sandbox und bei ihren Worktrees', async () => {
    const { changesOf, unsaved } = changesWith({ drafts: 2 })
    expect(await changesOf(path)).toEqual({ ...none, drafts: 2, total: 2 })
    expect(unsaved).toHaveBeenCalledExactlyOnceWith([path, join(`${path}.worktrees`)])
  })

  it.each<[string, Situation]>([
    ['ein Speicher mit Entwürfen ist nicht lesbar', { drafts: { reason: 'unreadable' } }],
    ['Git fehlt', { state: { reason: 'missing' } }],
    ['Git scheitert oder antwortet nicht', { state: { reason: 'failed', detail: 'git status: timeout' } }],
    ['keine gültige Markierung', { known: false }]
  ])('ist unbekannt, nie unverändert: %s', async (_name, situation) => {
    const { changesOf, log } = changesWith(situation)
    expect(await changesOf(path)).toEqual({ reason: 'unknown' })
    expect(log.error).toHaveBeenCalledOnce()
  })

  it.each<[string, Situation]>([
    ['vor dem Lesen', { known: false }],
    ['während Git liest', { state: { reason: 'failed' } }]
  ])('ist unbekannt, aber kein Fehler, wenn sie inzwischen gelöscht ist: %s', async (_name, situation) => {
    const { changesOf, log } = changesWith({ ...situation, there: false })
    expect(await changesOf(path)).toEqual({ reason: 'unknown' })
    expect(log.error).not.toHaveBeenCalled()
  })

  it('meldet einen Fehler an einer beiseitegelegten, obwohl unter ihrem Pfad nichts mehr liegt', async () => {
    const { changesOf, log } = changesWith({ state: { reason: 'failed' }, there: false })
    const aside = { path: absolutePath('/sandboxes/.loeschen-abc234'), firstCommit: FAKE_COMMIT }
    expect(await changesOf(path, aside)).toEqual({ reason: 'unknown' })
    expect(log.error).toHaveBeenCalledOnce()
  })

  it('fragt ohne Markierung kein Git und fängt auch eine Ausnahme', async () => {
    const without = changesWith({ known: false })
    await without.changesOf(path)
    expect(without.git.state).not.toHaveBeenCalled()
    const broken = changesWith()
    broken.git.state.mockRejectedValue(new Error('kaputt'))
    expect(await broken.changesOf(path)).toEqual({ reason: 'unknown' })
  })
})
