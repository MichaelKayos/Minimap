/** Ersatz für den Port `SandboxGit` (ADR 0048): merkt sich die Aufrufe und legt nur den Ordner `.git` an. */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { AbsolutePath } from '../../src/shared/brands'
import type { SandboxGit, SandboxGitRefusal, SandboxGitState } from '../../src/main/ports/sandbox-git'

export const FAKE_COMMIT = 'c'.repeat(40)

/** Der Stand gleich nach dem Anlegen. */
export const CLEAN_STATE: SandboxGitState = { commits: 0, stashes: 0, files: 0, worktrees: [] }

interface FakeAnswers {
  ready?: boolean
  refusal?: SandboxGitRefusal
  state?: SandboxGitState | SandboxGitRefusal
}

export function fakeSandboxGit({ ready = true, refusal, state = CLEAN_STATE }: FakeAnswers = {}) {
  const commits: { folder: AbsolutePath; message: string; excluded: readonly string[] }[] = []
  const repairs: { folder: AbsolutePath; worktrees: readonly AbsolutePath[] }[] = []
  const git: SandboxGit = {
    ready: async () => ready,
    state: async () => state,
    async repair(folder, worktrees) {
      repairs.push({ folder, worktrees })
      return refusal
    },
    async firstCommit(folder, commit) {
      commits.push({ folder, ...commit })
      mkdirSync(join(folder, '.git'))
      return refusal ?? { hash: FAKE_COMMIT }
    }
  }
  return { ...git, commits, repairs }
}
