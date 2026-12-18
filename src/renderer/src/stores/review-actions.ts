import { defineStore } from 'pinia'
import { ref, shallowReactive } from 'vue'
import { commentItems } from '../workflow/workflow-notices'
import { readHandoffChat } from '../workflow/handoff-chat'
import { quickActions } from './quick-accept'
import { sessionName } from '../../../shared/workflow/prompt'
import type { Ticket, TicketWriteResult } from '../../../shared/workflow/model'
import type { DecisionAction } from '../../../shared/workflow/review-write'
import type { ReviewSelection } from '../../../shared/workflow/return-history'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { fileProblemMessage } from '../errors/readable-error'
import { useWorkflowTemplatesStore } from './workflow-templates'
import { useWorkflowWritesStore } from './workflow-writes'

interface Submission {
  confirmed?: number[]
  review?: ReviewSelection | undefined
  ticket: Ticket
  action: DecisionAction
  notes: ReviewNote[]
  start: boolean
  stand: string
  warnings: string[]
}
export interface Receipt {
  quick?: boolean
  comment?: string | undefined
  kind: DecisionAction['kind']
  time: number
  stand: string
  warnings: string[]
  handedOff: boolean
  session: 'none' | 'pending' | 'started' | 'unlinked' | 'failed' | 'statusFailed'
}
export const useReviewActionsStore = defineStore('review-actions', () => {
  const writes = useWorkflowWritesStore()
  const templates = useWorkflowTemplatesStore()
  const receipts = shallowReactive(new Map<string, Receipt>())
  const busy = ref(new Set<string>())
  // Eigene IDs für den stillen Start ohne Startfeld und ohne weiteren Dialog.
  let requestId = Number.MIN_SAFE_INTEGER
  async function startRework(ticket: Ticket, linkedChat: boolean): Promise<Receipt['session']> {
    const template = templates.builtinTemplates.find((entry) => entry.id === 'nacharbeit')
    if (!template) return 'failed'
    try {
      const choices = await api.newSession.choices()
      let prompt = templates.fillTemplate(template.prompt, templates.ticketSubject(ticket))
      if (linkedChat) {
        const chat = await readHandoffChat(ticket)
        if (!chat) return 'failed'
        prompt += '\n\n' + m().workflow.handoff.context + '\n' + JSON.stringify(chat)
      }
      const worktree = ticket.worktree ? { kind: 'existing' as const, path: ticket.worktree } : undefined
      const result = await api.newSession.start({
        requestId: ++requestId,
        request: { ...choices, folder: '', name: sessionName(ticket), prompt, worktree, remember: false }
      })
      if (!result.ok) return 'failed'
      const linked = await writes.writeLink({ path: ticket.path, sessionId: result.sessionId }).catch(() => false)
      return linked ? 'started' : 'unlinked'
    } catch {
      return 'failed'
    }
  }

  function refusal(write: Exclude<TicketWriteResult, { kind: 'saved' }>) {
    const { delivery, ticket: labels } = m().workflow
    if (write.kind === 'changed') {
      if (write.ticket) writes.replaceTicket(write.ticket)
      return labels.conflict
    }
    if (write.kind === 'failed') return labels.writeFailed(fileProblemMessage(write))

    if (write.reason === 'gone') return delivery.overlap
    if (write.reason === 'limit') return delivery.large
    return labels.refused[write.reason]
  }
  async function beginSelected({ ticket, notes, action }: Submission) {
    if (action.kind !== 'return') return false
    const selected = new Set(action.selected)
    // Die Übergabe selbst hat jede übernommene Fassung genau einmal erhöht.
    const targets = notes.filter((n) => selected.has(n.id)).map((n) => ({ id: n.id, version: n.version + 1 }))
    if (!targets.length) return true
    try {
      const result = await api.workflow.changeReviewNotes({ path: ticket.path, change: { kind: 'begin', targets } })
      return !('reason' in result)
    } catch {
      return false
    }
  }

  async function record(input: Submission, ticket: Ticket, handedOff: boolean) {
    const { action, stand, warnings } = input
    const { path } = ticket
    const start = input.start && action.kind === 'return' && handedOff
    const receipt: Receipt = {
      kind: action.kind,
      comment: action.kind === 'return' ? commentItems(ticket.comments).at(-1) : undefined,
      time: Date.now(),
      stand,
      warnings,
      handedOff,
      session: start ? 'pending' : 'none'
    }
    receipts.set(path, receipt)
    writes.replaceTicket(ticket)
    if (!start) return
    const session = await startRework(ticket, action.kind === 'return' && !!action.handoff?.chat)
    const changed = session === 'failed' || (await beginSelected(input))
    receipts.set(path, { ...receipt, session: changed || session === 'unlinked' ? session : 'statusFailed' })
  }
  async function submit(input: Submission) {
    const { ticket, action, notes } = input
    const { path, hash } = ticket
    const { delivery, ticket: labels } = m().workflow
    if (busy.value.has(path) || writes.isBusy(path)) return labels.saving
    busy.value.add(path)
    try {
      const { write, handedOff, revisionChanged, chatPending } = await api.workflow.decide({
        review: input.review,
        confirmed: input.confirmed,
        path,
        hash,
        action,
        notes: notes.map(({ id, version }) => ({ id, version }))
      })
      if (revisionChanged) return delivery.stateChanged
      if (chatPending) return delivery.chatPending
      if (write.kind !== 'saved') return refusal(write)
      await record(input, write.ticket, handedOff)
      return undefined
    } catch {
      return delivery.failed
    } finally {
      busy.value.delete(path)
    }
  }
  return { busy, receipts, submit, ...quickActions(receipts, busy.value) }
})
