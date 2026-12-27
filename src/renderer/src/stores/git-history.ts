import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { CommitDetails } from '../../../shared/git/commit-details'
import type { GitBarReason, GitDiffTarget } from '../../../shared/git/git-bar'
import { HISTORY_PAGE, MAX_HISTORY_COMMITS, type History } from '../../../shared/git/history'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { latest } from '../util/latest'
import { useGitBarStore } from './git-bar'

/** Was die Leiste über den Verlauf weiß. */
type HistoryRead = { kind: 'reading' } | { kind: 'read'; history: History } | { kind: 'failed'; reason: GitBarReason }

/** Was über einen geöffneten Commit feststeht. */
export type CommitRead =
  | { kind: 'reading' }
  | { kind: 'read'; details: CommitDetails }
  | { kind: 'failed'; reason: GitBarReason }

/** Gleiche Commitdetails für Leiste und Hauptseite, jeweils mit eigener Auswahl. */
export async function readGitCommit(hash: string): Promise<CommitRead> {
  let answer: CommitRead
  try {
    const result = await api.gitBar.commit({ hash })
    answer = result.ok ? { kind: 'read', details: result } : { kind: 'failed', reason: result.reason }
  } catch (error) {
    reportError('Commit der Git-Leiste lesen', error)
    answer = { kind: 'failed', reason: 'git' }
  }
  return answer
}

/**
 * „Verlauf“ der Git-Leiste (git/06, G4): die Linie des aktuellen Branches mit
 * dem, was ihre Merges hereinholten, welche Merges gegen die Ansicht auf- oder
 * zugeklappt sind (`flipped`), der geöffnete Commit mit seinen Details und
 * „Ältere laden“. Nur die letzte Antwort zählt.
 */
export const useGitHistoryStore = defineStore('git-history', () => {
  const read = shallowRef<HistoryRead>({ kind: 'reading' })
  const count = ref(HISTORY_PAGE)
  /** Merges, die gegen den Standard der Ansicht stehen („+n“). */
  const flipped = ref(new Set<string>())
  /** Der Commit mit offenen Details und was über ihn feststeht. */
  const selected = shallowRef<{ hash: string; read: CommitRead }>()
  const nextHistory = latest()
  const nextCommit = latest()

  /** Liest die Linie neu, so viele Commits wie bisher gezeigt; der alte Stand bleibt bis zur Antwort. */
  async function load(): Promise<void> {
    const current = nextHistory()
    let answer: HistoryRead
    try {
      const result = await api.gitBar.history({ count: count.value })
      answer = result.ok ? { kind: 'read', history: result } : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Verlauf der Git-Leiste lesen', error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (current()) read.value = answer
  }

  /** „Ältere laden“: noch eine Seite mehr. */
  function loadMore(): Promise<void> {
    count.value = Math.min(MAX_HISTORY_COMMITS, count.value + HISTORY_PAGE)
    return load()
  }

  /** „+n“ an einem Merge: klappt ihn gegen die Ansicht auf oder zu. */
  function toggleMerge(hash: string): void {
    const next = new Set(flipped.value)
    if (!next.delete(hash)) next.add(hash)
    flipped.value = next
  }

  /** Beim Wechsel der Ansicht gilt wieder ihr Standard. */
  function resetMerges(): void {
    flipped.value = new Set()
  }

  /** Öffnet die Details eines Commits oder schließt sie, wenn er schon offen ist. */
  async function toggleCommit(hash: string): Promise<void> {
    const current = nextCommit()
    if (selected.value?.hash === hash) {
      selected.value = undefined
      return
    }
    selected.value = { hash, read: { kind: 'reading' } }
    const answer = await readGitCommit(hash)
    if (current()) selected.value = { hash, read: answer }
  }

  /** Zeigt den Diff einer Datei im Feld (git/06). */
  function openDiff(target: GitDiffTarget): void {
    void useGitBarStore().showInWorkspace({ kind: 'gitDiff', target })
  }

  /** „Hash kopieren“: in die Zwischenablage; `true`, wenn es ging. */
  async function copyHash(hash: string): Promise<boolean> {
    try {
      return (await api.clipboard.writeText(hash)).ok
    } catch (error) {
      reportError('Hash eines Commits kopieren', error)
      return false
    }
  }

  /** Die Leiste ist zu: Der Stand verfällt, laufende Antworten zählen nicht mehr. */
  function clear(): void {
    nextHistory()
    nextCommit()
    read.value = { kind: 'reading' }
    selected.value = undefined
    count.value = HISTORY_PAGE
  }

  return {
    read,
    count,
    flipped,
    selected,
    load,
    loadMore,
    toggleMerge,
    resetMerges,
    toggleCommit,
    openDiff,
    copyHash,
    clear
  }
})
