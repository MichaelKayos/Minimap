/**
 * Die Übergabe einer Frage an einen Agenten der Inbox im App-Rahmen (agent-driven-interactions/21, Q29): Empfänger
 * laden, für den gewählten die Vorschau lesen, nach Bestätigung übergeben. Vorschau und Empfänger ändern nichts;
 * Abbrechen verwirft nur die Vorschau. Die Bestätigung trägt die Revision der Vorschau und die ausdrückliche
 * Mitnahme offener Zustellungen. Nach der Übergabe liest die Frage ihren Stand über `interactions.changed` neu.
 */
import { ref, shallowRef } from 'vue'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { HandoverPreview, HandoverRecipient } from '../../../shared/interactions/handover-preview'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useInteractionHandoverStore } from '../stores/interaction-handover'

type HandoverProblem = 'unavailable' | 'conflict' | 'closed' | 'other'

const problemOf = (reason: string): HandoverProblem =>
  reason === 'unavailable' || reason === 'conflict' || reason === 'closed' ? reason : 'other'

export function useInteractionHandover(item: () => FrameItem) {
  const store = useInteractionHandoverStore()
  const recipients = shallowRef<HandoverRecipient[]>()
  const preview = shallowRef<HandoverPreview>()
  const carry = ref(false)
  const busy = ref(false)
  const problem = ref<HandoverProblem>()
  const done = shallowRef<{ name: string; notice: 'sent' | 'failed' }>()

  async function guarded(what: string, run: () => Promise<void>): Promise<void> {
    problem.value = undefined
    busy.value = true
    try {
      await run()
    } catch (error) {
      reportError(`Übergabe: ${what}`, error)
      problem.value = 'other'
    } finally {
      busy.value = false
    }
  }

  const load = () =>
    guarded('Empfänger', async () => {
      const result = await api.interactionHandover.recipients({ interactionId: item().interactionId })
      if ('reason' in result) problem.value = problemOf(result.reason)
      recipients.value = 'reason' in result ? [] : result
    })

  const choose = (agent: string) =>
    guarded('Vorschau', async () => {
      preview.value = undefined
      carry.value = false
      if (!agent) return
      const result = await api.interactionHandover.preview({ interactionId: item().interactionId, agent })
      if ('reason' in result) problem.value = problemOf(result.reason)
      else preview.value = result
    })

  function cancel(): void {
    preview.value = undefined
    carry.value = false
  }

  const confirm = () =>
    guarded('Bestätigung', async () => {
      const shown = preview.value
      if (!shown) return
      const result = await store.confirm({
        interactionId: item().interactionId,
        version: item().version,
        agent: shown.recipient.agent,
        carry: carry.value,
        expected: shown.revision,
        confirmed: true
      })
      if ('reason' in result) {
        problem.value = problemOf(result.reason)
        return
      }
      preview.value = undefined
      done.value = { name: result.recipient.name, notice: result.notice }
    })

  return { recipients, preview, carry, busy, problem, done, load, choose, cancel, confirm }
}
