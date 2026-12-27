import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { GitAction, GitActionOutcome, GitActionReason } from '../../../shared/git/git-actions'
import type { GitBarReason } from '../../../shared/git/git-bar'
import type { Stash, StashFiles } from '../../../shared/git/stashes'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { normalizeStashMessage } from '../git-bar/stash-rows'
import { latest } from '../util/latest'
import { useGitActionsStore } from './git-actions'
import { useGitBarStore } from './git-bar'
import { useGitWorkingStore } from './git-working'

/** Was die Leiste über die Stashes weiß. */
type StashesRead = { kind: 'reading' } | { kind: 'read'; stashes: Stash[] } | { kind: 'failed'; reason: GitBarReason }

/** Was über die Dateien eines geöffneten Stashes feststeht. */
export type StashFilesRead =
  | { kind: 'reading' }
  | { kind: 'read'; files: StashFiles }
  | { kind: 'failed'; reason: GitBarReason }

/** Grund einer fehlgeschlagenen Stash-Aktion zum Zeigen als Wort (etwa Konflikte). */
interface StashOutcome {
  reason: GitActionReason
  gitMessage?: string | undefined
}

/**
 * „Stashes“ in der Git-Leiste (git-integration/10, I15): Liste der Stashes,
 * geöffneter Stash mit seinen Dateien, und die schreibenden Aktionen Anlegen,
 * Anwenden, Pop und Drop. Zur Auswahl gehört auch die angezeigte Liste.
 */
export const useGitStashesStore = defineStore('git-stashes', () => {
  const read = shallowRef<StashesRead>({ kind: 'reading' })
  const selected = shallowRef<{ hash: string; index: number; proof?: string; read: StashFilesRead }>()
  const outcome = shallowRef<StashOutcome>()
  const nextList = latest()
  const nextFiles = latest()

  function isSelected(stash: Pick<Stash, 'hash' | 'index' | 'proof'>): boolean {
    const current = selected.value
    return current?.hash === stash.hash && current.index === stash.index && current.proof === stash.proof
  }

  /** Liest die Stashes neu; der alte Stand bleibt bis zur Antwort. */
  async function load(): Promise<void> {
    const current = nextList()
    let answer: StashesRead
    try {
      const result = await api.gitBar.stashes()
      answer = result.ok ? { kind: 'read', stashes: result.stashes } : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Stashes der Git-Leiste lesen', error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (!current()) return
    read.value = answer
    if (selected.value && (answer.kind !== 'read' || !answer.stashes.some(isSelected))) {
      nextFiles()
      selected.value = undefined
    }
  }

  /** Öffnet die Dateien eines Stashes oder schließt sie, wenn er schon offen ist. */
  async function toggleStash(stash: Pick<Stash, 'hash' | 'index' | 'untracked' | 'proof'>): Promise<void> {
    const current = nextFiles()
    if (isSelected(stash)) {
      selected.value = undefined
      return
    }
    selected.value = {
      hash: stash.hash,
      index: stash.index,
      ...(stash.proof && { proof: stash.proof }),
      read: { kind: 'reading' }
    }
    let answer: StashFilesRead
    try {
      const result = await api.gitBar.stashFiles({ hash: stash.hash, untracked: stash.untracked })
      answer = result.ok
        ? { kind: 'read', files: { files: result.files, fileCount: result.fileCount } }
        : { kind: 'failed', reason: result.reason }
    } catch (error) {
      reportError('Dateien eines Stashes lesen', error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (current())
      selected.value = {
        hash: stash.hash,
        index: stash.index,
        ...(stash.proof && { proof: stash.proof }),
        read: answer
      }
  }

  /** Legt einen Stash mit optionaler Nachricht an (`stash push -u`). */
  async function create(message?: string): Promise<GitActionOutcome> {
    const actions = useGitActionsStore()
    const bar = useGitBarStore()
    const working = useGitWorkingStore()
    outcome.value = undefined
    const text = message === undefined ? undefined : normalizeStashMessage(message)
    const action: GitAction = text ? { kind: 'stash-push', message: text } : { kind: 'stash-push' }
    const result = await actions.run(action)
    if (result.ok) {
      if (bar.collapsed.includes('stashes')) bar.toggleSection('stashes')
      void Promise.all([load(), working.load()])
    } else {
      outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
    }
    return result
  }

  /** Der Listenplatz allein kann inzwischen eine andere Änderung bezeichnen. */
  async function apply(
    stash: Stash,
    kind: 'stash-apply' | 'stash-pop' | 'stash-drop' = 'stash-apply'
  ): Promise<GitActionOutcome> {
    const actions = useGitActionsStore()
    const action: GitAction = {
      kind,
      index: stash.index,
      hash: stash.hash,
      ...(kind !== 'stash-apply' && stash.proof && { proof: stash.proof })
    }
    if (kind !== 'stash-drop' && !(await actions.preflight(action))) return { ok: false, reason: 'cancelled' }
    outcome.value = undefined
    const result = await actions.run(action)
    if (!result.ok && result.reason === 'cancelled') return result
    if (!result.ok) {
      outcome.value = { reason: result.reason, gitMessage: result.gitMessage }
      if (kind === 'stash-apply' && result.reason === 'refused') {
        nextFiles()
        selected.value = undefined
        void load()
      }
    }
    if (kind !== 'stash-apply') {
      nextFiles()
      selected.value = undefined
    }
    if (kind !== 'stash-apply' || result.ok || result.reason === 'conflict') {
      await Promise.all([load(), useGitWorkingStore().load()])
    }
    return result
  }

  function clearOutcome(): void {
    outcome.value = undefined
  }

  /** Die Leiste ist zu: Der Stand verfällt, laufende Antworten zählen nicht mehr. */
  function clear(): void {
    nextList()
    nextFiles()
    read.value = { kind: 'reading' }
    selected.value = undefined
    outcome.value = undefined
  }

  return { read, selected, outcome, load, toggleStash, create, apply, isSelected, clearOutcome, clear }
})
