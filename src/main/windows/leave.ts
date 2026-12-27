/**
 * Fragt die Oberfläche eines Fensters, ob es sich schließen lässt. Sie fragt
 * bei ungespeicherten Änderungen nach und antwortet erst, wenn der Nutzer
 * entschieden hat.
 */
import type { DraftReference } from '../../shared/markdown-draft'
import type { AbsolutePath, ConnectionId } from '../../shared/brands'
import { app } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'
import { windowQuestions } from '../page/window-question'
import type { ScopeOf } from '../page/connection-scope'

/** Antwortet die Oberfläche nicht, fragt das System, ob das Fenster trotzdem schließen soll. */
async function askNatively(contents: WindowConnection, dialog: Pick<DialogHost, 'message'>): Promise<boolean> {
  const text = messages().dialogs.leaveUnanswered
  const response = await dialog.message(contents, {
    kind: 'question',
    message: text.message,
    detail: text.detail,
    buttons: [text.leave, text.stay],
    defaultId: 1,
    cancelId: 1
  })
  return response === 0
}

/**
 * Die Rückfrage vor dem Schließen mit ihren offenen Fragen: ein Zustand für alle Fenster, im Zusammenbau gebaut
 * (architecture/94). Ein Fenster, das schließt, abstürzt oder neu lädt, hat nichts mehr zu verlieren.
 */
export function createLeave(discard?: (root: AbsolutePath, draft: DraftReference) => void) {
  const questions = windowQuestions<boolean | DraftReference[]>(true)
  const pending = new Map<ConnectionId, DraftReference[]>()
  const approvals = new Map<ConnectionId, { requestId: number; transition: symbol; valid: boolean }>()

  /** `true`: Das Fenster darf sich schließen. */
  function askToLeave(
    contents: WindowConnection,
    dialog: Pick<DialogHost, 'message'>,
    scopeOf: ScopeOf,
    transition = Symbol()
  ): Promise<boolean> {
    if (contents.isClosed()) return Promise.resolve(true)
    const id = contents.id
    pending.delete(id)
    const approval = { requestId: 0, transition, valid: false }
    approvals.set(id, approval)
    if (contents.isCrashed() || contents.isLoading()) {
      approval.valid = true
      return Promise.resolve(true)
    }
    return questions
      .ask(
        contents,
        scopeOf,
        (requestId) => {
          approval.requestId = requestId
          publish(contents, app.leaveRequested, requestId)
        },
        () => askNatively(contents, dialog)
      )
      .then((answer) => {
        if (approvals.get(id) !== approval || answer === false) return false
        if (Array.isArray(answer)) pending.set(id, answer)
        approval.valid = true
        return true
      })
  }

  return {
    /** Erst nach allen Rückfragen (andere Fenster, Shells, Sessions) ist die Entscheidung endgültig. */
    closed(id: ConnectionId, root: AbsolutePath | undefined) {
      approvals.delete(id)
      const drafts = pending.get(id)
      pending.delete(id)
      if (root && drafts) for (const draft of drafts) discard?.(root, draft)
    },
    askToLeave,
    checkingLeave: questions.acknowledged,
    /** Eine spätere Einzelfrage darf nie die Zustimmung zum App-Ende ersetzen oder umgekehrt. */
    stillAllowed(page: WindowConnection, transition: symbol) {
      const approval = approvals.get(page.id)
      return page.isClosed() || (approval?.transition === transition && approval.valid)
    },
    /** Nur das Fenster, das gefragt wurde, antwortet. */
    answerLeave(requestId: number, allowed: boolean, from: Pick<WindowConnection, 'id'>, drafts?: DraftReference[]) {
      const approval = approvals.get(from.id)
      if (!allowed && approval?.requestId === requestId) {
        approvals.delete(from.id)
        pending.delete(from.id)
      }
      questions.answer(requestId, allowed && drafts ? drafts : allowed, from)
    }
  }
}

export type Leave = ReturnType<typeof createLeave>
