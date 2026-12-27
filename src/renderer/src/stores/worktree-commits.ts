import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { WorktreeCommit, WorktreeCommitReason } from '../../../shared/git/worktree-details'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { latest } from '../util/latest'

/** Was über einen aufgeklappten Commit feststeht. */
type CommitRead =
  | { kind: 'reading' }
  | { kind: 'read'; commit: WorktreeCommit }
  | { kind: 'failed'; reason: WorktreeCommitReason }

/**
 * Die aufgeklappten Commits in der Ansicht eines Worktrees (worktree-management/34,
 * Q55), je Hash, mit Nachricht und Dateien. Gelesen wird erst beim Aufklappen und
 * nur einmal. Das gilt bis zum Wechsel des Worktrees (`reset`), gemerkt wird nichts.
 */
export const useWorktreeCommitsStore = defineStore('worktree-commits', () => {
  const opened = shallowRef<ReadonlySet<string>>(new Set())
  const reads = shallowRef<ReadonlyMap<string, CommitRead>>(new Map())
  const nextPlace = latest()
  let samePlace = nextPlace()

  /** Die Ansicht zeigt einen anderen Worktree: alles zu, laufende Antworten zählen nicht mehr. */
  function reset(): void {
    samePlace = nextPlace()
    opened.value = new Set()
    reads.value = new Map()
  }

  const setRead = (hash: string, read: CommitRead): void => {
    reads.value = new Map(reads.value).set(hash, read)
  }

  async function load(worktree: string, hash: string): Promise<void> {
    const current = samePlace
    setRead(hash, { kind: 'reading' })
    let read: CommitRead
    try {
      const result = await api.worktrees.worktreeCommit({ worktree, hash })
      read = result.ok ? { kind: 'read', commit: result } : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Commit eines Worktrees lesen', error)
      read = { kind: 'failed', reason: 'git' }
    }
    if (current()) setRead(hash, read)
  }

  /** Klappt den Commit auf oder zu; was beim letzten Mal scheiterte, liest das Aufklappen neu. */
  async function toggle(worktree: string, hash: string): Promise<void> {
    const next = new Set(opened.value)
    const closing = next.delete(hash)
    if (!closing) next.add(hash)
    opened.value = next
    const known = reads.value.get(hash)
    if (!closing && (!known || known.kind === 'failed')) await load(worktree, hash)
  }

  return { opened, reads, toggle, reset }
})
