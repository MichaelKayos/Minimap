import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { GitBarReason } from '../../../shared/git/git-bar'
import type { WorkingState } from '../../../shared/git/working-changes'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { latest } from '../util/latest'

/** Was die Leiste über den Arbeitsordner weiß: noch beim Lesen, gelesen oder ein Grund. */
type WorkingRead =
  | { kind: 'reading' }
  | { kind: 'read'; state: WorkingState }
  | { kind: 'failed'; reason: GitBarReason }

/**
 * Kopf und „Änderungen“ der Git-Leiste (git/06): Branch, Upstream und die
 * Dateien im Arbeitsordner. Gelesen, wenn die Leiste es sagt
 * (`use-git-bar-refresh.ts`); nur die letzte Antwort zählt. Spätere Aktionen
 * (Vormerken, Commit, Stash, git-integration) gehören hierher.
 */
export const useGitWorkingStore = defineStore('git-working', () => {
  const read = shallowRef<WorkingRead>({ kind: 'reading' })
  const next = latest()

  /** Liest neu; der alte Stand bleibt bis zur Antwort stehen. */
  async function load(): Promise<void> {
    const current = next()
    let answer: WorkingRead
    try {
      const result = await api.gitBar.workingState()
      answer = result.ok ? { kind: 'read', state: result } : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Änderungen der Git-Leiste lesen', error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (current()) read.value = answer
  }

  /** Die Leiste ist zu: Der Stand verfällt, eine laufende Antwort zählt nicht mehr. */
  function clear(): void {
    next()
    read.value = { kind: 'reading' }
  }

  return { read, load, clear }
})
