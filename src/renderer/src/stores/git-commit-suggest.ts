import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { CommitSuggestOutcome, CommitSuggestReason } from '../../../shared/git/commit-suggest'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { firstLineOf } from '../git-bar/commit-suggest-rules'
import { useDialogsStore } from './dialogs'
import { useGitCommitStore } from './git-commit'
import { useStartupStore } from './startup'

/**
 * Commit-Nachricht von Claude vorschlagen lassen (git-integration/07, I10):
 * ruft `claude -p` über den Hauptprozess auf, fragt vorher nach, wenn schon
 * Text im Commit-Feld steht, und schreibt das Ergebnis bearbeitbar in
 * `useGitCommitStore().message`. „Abbrechen“ beendet den laufenden Prozess.
 */
export const useGitCommitSuggestStore = defineStore('git-commit-suggest', () => {
  const commit = useGitCommitStore()
  const dialogs = useDialogsStore()
  const startup = useStartupStore()

  const suggesting = ref(false)
  const failure = shallowRef<CommitSuggestReason>()
  let activeRequest: number | undefined
  let requests = 0

  /** Bricht den laufenden Vorschlag ab; der Hauptprozess beendet `claude -p`. */
  function cancel(): void {
    const requestId = activeRequest
    if (requestId === undefined) return
    activeRequest = undefined
    suggesting.value = false
    failure.value = undefined
    api.gitActions
      .cancelSuggest({ requestId })
      .catch((error: unknown) => reportError('Commit-Vorschlag abbrechen', error))
  }

  /** Fordert einen Vorschlag an; überschreibt eine vorhandene Nachricht nur nach Rückfrage. */
  async function suggest(): Promise<boolean> {
    if (suggesting.value) {
      cancel()
      return false
    }
    if (startup.sessionBlock !== undefined) return false

    if (commit.message.trim() !== '') {
      const texts = m().gitCommitSuggest.replace
      const confirmed = await dialogs.confirm({
        title: texts.title,
        body: texts.body(firstLineOf(commit.message)),
        action: texts.action,
        name: 'replace-commit-message'
      })
      if (!confirmed) return false
    }

    const requestId = ++requests
    activeRequest = requestId
    suggesting.value = true
    failure.value = undefined
    let result: CommitSuggestOutcome
    try {
      result = await api.gitActions.suggestCommit({ requestId })
    } catch (error) {
      reportError('Commit-Nachricht vorschlagen', error)
      result = { ok: false, reason: 'failed' }
    }
    if (activeRequest !== requestId) return false
    activeRequest = undefined
    suggesting.value = false
    if (result.ok) {
      commit.message = result.message
      return true
    }
    if (result.reason !== 'cancelled') failure.value = result.reason
    return false
  }

  function clearFailure(): void {
    failure.value = undefined
  }

  return { suggesting, failure, suggest, cancel, clearFailure }
})
