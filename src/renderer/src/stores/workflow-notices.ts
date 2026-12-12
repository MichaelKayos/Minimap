/**
 * Das Workflow-Board, seine Hinweise: in den Ticket-Details (`ticket`) und
 * unter dem Kopf des Boards (`board`), sonst im Fenster. Gehalten im Store der
 * Hinweise des Fensters; hier steht, wohin ein Hinweis des Boards gehört.
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { noticeTone } from '../workflow/workflow-notices'
import { NOTICE_TTL, useNoticesStore, type NoticeAction } from './notices'
import { useWorkflowStateStore } from './workflow-state'

/**
 * Was ein Hinweis anbieten kann. `kind` sagt der Oberfläche, worum es geht
 * (etwa für ein Symbol oder einen Test), `run` tut es. Der Hinweis
 * verschwindet nach `run`.
 */
type NoticeActionKind = 'undoMove' | 'reopen' | 'reapply' | 'retry' | 'openTicket' | 'retryLink' | 'undoRemove'

/** Ein Hinweis in den Ticket-Details oder unter dem Kopf des Boards. */
export interface WorkflowNotice {
  text: string
  error: boolean
  /**
   * Ein Hinweis zur Eingabe oder eine Ablehnung („nicht in diesem Ordner“,
   * „Erst triagieren“), kein Fehler: Er bleibt stehen wie ein Fehler, bis die
   * nächste Handlung ihn ablöst, sieht aber neutral aus (workflow-board/26).
   */
  hint?: boolean | undefined
  action?: NoticeAction | undefined
}

export const useWorkflowNoticesStore = defineStore('workflow-notices', () => {
  const state = useWorkflowStateStore()
  const notices = useNoticesStore()

  /** Der Hinweis einer Art, wie die Oberfläche ihn kennt. */
  function workflowNoticeOf(kind: 'ticket' | 'board'): WorkflowNotice | undefined {
    const item = notices.ofKind(kind)
    if (!item) return undefined
    return {
      text: item.text,
      error: item.tone !== 'success',
      ...(item.tone === 'hint' ? { hint: true } : {}),
      action: item.action
    }
  }
  /** Was das geöffnete Ticket zuletzt meldete: Ablehnung, Fehler oder Erfolg. */
  const ticketNotice = computed(() => workflowNoticeOf('ticket'))
  /**
   * Ergebnis von Einstellen und Wiederbeleben, Verschieben und Hinweise zu
   * anderen Tickets, unter dem Kopf des Boards: Eine Ecke läge über den
   * Ticket-Details.
   */
  const boardNotice = computed(() => workflowNoticeOf('board'))

  /** Setzt einen Hinweis. Ein Erfolg verschwindet nach einer Weile von selbst, ein Fehler bleibt. */
  function showNotice(where: 'ticket' | 'board', notice: WorkflowNotice | undefined): void {
    if (!notice) {
      notices.closeKind(where)
      return
    }
    const ttl = notice.error ? NOTICE_TTL.stays : notice.action ? NOTICE_TTL.withAction : NOTICE_TTL.success
    notices.show({ kind: where, tone: noticeTone(notice), text: notice.text, action: notice.action, ttl })
  }

  /** Eine Aktion, nach der der Hinweis verschwindet. */
  function action(where: 'ticket' | 'board', kind: NoticeActionKind, label: string, run: () => void): NoticeAction {
    return {
      kind,
      label,
      run: () => {
        showNotice(where, undefined)
        run()
      }
    }
  }

  /** Die nächste Handlung macht einen Erfolg oder Eingabehinweis von vorher hinfällig. */
  function clearSuccess(): void {
    if (ticketNotice.value && noticeTone(ticketNotice.value) !== 'error') showNotice('ticket', undefined)
    if (boardNotice.value && noticeTone(boardNotice.value) !== 'error') showNotice('board', undefined)
  }

  function notify(text: string, error = false, noticeAction?: NoticeAction): void {
    showNotice('ticket', { text, error, action: noticeAction })
  }

  /** Ein Hinweis zur Eingabe im offenen Ticket: bleibt bis zur nächsten Handlung, ist aber kein Fehler. */
  function notifyHint(text: string): void {
    showNotice('ticket', { text, error: true, hint: true })
  }

  /** Ein Hinweis unter dem Kopf des Boards. */
  function notifyBoard(text: string, error = false, noticeAction?: NoticeAction): void {
    showNotice('board', { text, error, action: noticeAction })
  }

  /** Ein Hinweis zu einer Änderung: im Board unter dem Kopf, sonst im Fenster. */
  function notifyPage(text: string): void {
    if (state.view === 'board') notifyBoard(text)
    else notices.showNotice(text)
  }

  /** Blendet den Hinweis der Ticket-Details aus. */
  function dismissNotice(): void {
    showNotice('ticket', undefined)
  }

  /** „Schließen“ am Hinweis unter dem Kopf des Boards. */
  function dismissBoardNotice(): void {
    showNotice('board', undefined)
  }

  /** Eine Ablehnung oder ein Hinweis zu einem Ticket: in den Details, wenn es offen ist, sonst im Fenster. */
  function reportFor(path: string, text: string, error: boolean, hint = false): void {
    const notice: WorkflowNotice = { text, error, ...(hint ? { hint } : {}) }
    if (path === state.ticketPath) showNotice('ticket', notice)
    else if (state.view === 'board') showNotice('board', notice)
    else notices.showNotice(text)
  }

  return {
    ticketNotice,
    boardNotice,
    showNotice,
    action,
    clearSuccess,
    notify,
    notifyHint,
    notifyBoard,
    notifyPage,
    dismissNotice,
    dismissBoardNotice,
    reportFor
  }
})
