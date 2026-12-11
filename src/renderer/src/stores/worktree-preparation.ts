import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { api } from '../app/api'
import type { PrepareAgainAnswer } from '../../../shared/git/worktree-preparation'
import type { SetupOrigin } from '../../../shared/git/worktree-setup'
import { worktreeName } from '../../../shared/git/worktrees'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { prepareFailureText, type PrepareProgress } from '../sessions/worktree-preparation'
import { useNoticesStore } from './notices'

/** „Vorbereiten“, solange der Dialog offen ist (worktree-management/20). */
export interface Preparing extends PrepareProgress {
  path: string
  /** Die Anfrage, deren Schritte und „Abbrechen“ zählen. */
  requestId: number
  /** Bei `asking`: die Befehle, die auf Zustimmung warten (Q34), und woher sie kommen. */
  commands?: string[] | undefined
  origins?: SetupOrigin[] | undefined
  /** Bei `failed`: der Grund als Satz. */
  failure?: string | undefined
}

/**
 * „Vorbereiten“ an einem nicht vorbereiteten Worktree (worktree-management/20,
 * Spec Q34, Q40): dieselbe Vorbereitung wie beim Anlegen, im Hauptprozess. Der
 * Dialog (`WorktreePrepareDialog.vue`) zeigt den Schritt, fragt nach nicht
 * zugelassenen Befehlen und bricht ab; fertig schließt er mit „<name> vorbereitet“,
 * und der Zustand „nicht vorbereitet“ geht mit der nächsten Meldung der Worktrees.
 */
export const useWorktreePreparationStore = defineStore('worktreePreparation', () => {
  const preparing = shallowRef<Preparing>()
  let requests = 0

  /** Die Schritte kommen aus dem Hauptprozess; nur die der laufenden Anfrage zählen. */
  const follow = followOnce(() => [
    api.git.onPreparation(({ requestId, phase }) => {
      const now = preparing.value
      if (now?.requestId === requestId && now.state === 'running') preparing.value = { ...now, phase }
    })
  ])

  /** „Vorbereiten“ im Menü ⋯ oder im Kopf der Ansicht: Der Dialog geht auf, und es beginnt. */
  function open(path: string): Promise<void> {
    preparing.value = { path, requestId: 0, state: 'running' }
    return run()
  }

  /** Bereitet vor; mit den Befehlen aus der Rückfrage („Ausführen“) nur noch sie. */
  async function run(): Promise<void> {
    const before = preparing.value
    if (!before) return
    const approved = before.state === 'asking' ? before.commands : undefined
    const requestId = ++requests
    preparing.value = { path: before.path, requestId, state: 'running' }
    let answer: PrepareAgainAnswer | { ok: false; reason: 'git' }
    try {
      answer = await api.git.prepareWorktree({ path: before.path, requestId, ...(approved && { approved }) })
    } catch (error) {
      reportError('Worktree vorbereiten', error)
      answer = { ok: false, reason: 'git' }
    }
    if (preparing.value?.requestId === requestId) settle(preparing.value, answer)
  }

  function settle(now: Preparing, answer: PrepareAgainAnswer | { ok: false; reason: 'git' }): void {
    if (answer.ok) {
      preparing.value = undefined
      useNoticesStore().showNotice(m().sidebar.worktreeList.prepareDialog.done(worktreeName(now.path)))
    } else if (answer.reason === 'cancelled') preparing.value = undefined
    else if (answer.reason === 'approval')
      preparing.value = { ...now, state: 'asking', commands: answer.commands, origins: answer.origins }
    else preparing.value = { ...now, state: 'failed', failure: prepareFailureText(answer) }
  }

  /** „Abbrechen“ und Schließen: Läuft es, bricht der Hauptprozess ab und der Dialog schließt danach; sonst gleich. */
  function cancel(): void {
    const now = preparing.value
    if (now?.state !== 'running') {
      preparing.value = undefined
      return
    }
    preparing.value = { ...now, state: 'cancelling' }
    api.git
      .cancelPreparation({ requestId: now.requestId })
      .catch((error: unknown) => reportError('Vorbereiten abbrechen', error))
  }

  return { preparing, follow, open, run, cancel }
})
