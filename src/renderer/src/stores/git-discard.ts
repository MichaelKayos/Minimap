import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import type { DiscardReceipt } from '../../../shared/git/git-actions'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { GitAction } from '../../../shared/git/git-actions'
import type { FolderSession } from '../../../shared/git/main-folder-sessions'
import {
  canConfirmDiscard,
  discardOutcomeText,
  discardSelection,
  type DiscardSelection
} from '../git-bar/discard-rules'
import type { GitFileRow } from '../git-bar/file-rows'
import { useGitActionsStore } from './git-actions'
import { useGitWorkingStore } from './git-working'

/** Die offene Rückfrage zum Verwerfen mit den gewählten Dateien, Sessions (I4) und einem eventuellen Grund. */
interface PendingDiscard extends DiscardSelection {
  proof?: string
  sessions: FolderSession[]
  error?: string | undefined
}

/**
 * Änderungen verwerfen in der Git-Leiste (git-integration/06, I4, I5): sammelt
 * die Dateien, fragt bei Sessions im Ordner nach und führt nach Bestätigung
 * `discard` über `useGitActionsStore().run` aus. Danach liest „Änderungen“ neu.
 */
export const useGitDiscardStore = defineStore('git-discard', () => {
  const actions = useGitActionsStore()
  const working = useGitWorkingStore()

  const pending = shallowRef<PendingDiscard>()
  const receipt = shallowRef<DiscardReceipt>()
  function copyFolder() {
    if (receipt.value)
      void api.clipboard
        .writeText(receipt.value.folder)
        .catch((error: unknown) => reportError('Sicherungsordner kopieren', error))
  }
  const busy = computed(() => actions.running !== undefined)

  /** Bereitet die Rückfrage vor und liest laufende Sessions im Hauptordner (I4). */
  async function request(rows: readonly GitFileRow[]): Promise<boolean> {
    if (actions.running) return false
    const selection = discardSelection(rows)
    if (selection.rows.length === 0) return false
    const action: GitAction = { kind: 'discard', tracked: selection.tracked, untracked: selection.untracked }
    const sessions = await actions.preflight(action)
    if (!sessions) return false
    if (actions.running) return false
    const proof = selection.untracked.length
      ? await api.gitActions
          .discardPreview({ tracked: selection.tracked, untracked: selection.untracked })
          .catch(() => null)
      : null
    if (actions.running) return false
    pending.value = { ...selection, sessions, ...(proof && { proof }) }
    return true
  }

  /** Führt das bestätigte Verwerfen aus und lädt „Änderungen“ neu; bei Fehler bleibt der Dialog mit dem Grund offen. */
  async function confirm(): Promise<boolean> {
    const current = pending.value
    if (!current || !canConfirmDiscard(current, busy.value)) return false
    pending.value = { ...current, error: undefined }
    const result = await actions.run({
      kind: 'discard',
      tracked: current.tracked,
      untracked: current.untracked,
      ...(current.proof && { proof: current.proof })
    })
    void working.load()
    if (result.discard) {
      receipt.value = result.discard
      pending.value = undefined
      return result.ok
    }
    if (result.ok) {
      pending.value = undefined
      return true
    }
    if (pending.value) {
      pending.value = { ...pending.value, error: discardOutcomeText(result.reason, result.gitMessage) }
    }
    return false
  }

  /** Schließt die Rückfrage ohne Verwerfen; während es läuft, bleibt sie stehen. */
  function cancel(): void {
    if (!actions.running) pending.value = undefined
  }

  return { receipt, copyFolder, pending, busy, request, confirm, cancel }
})
