import { createPinia, setActivePinia } from 'pinia'
import { shallowRef } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { session, ticket } from '../../../builders'
import type { NextStart } from '@src/shared/workflow/board'
import { useTicketNextStep } from '@src/renderer/src/composables/use-ticket-next-step'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useWorkflowSessionsStore } from '@src/renderer/src/stores/workflow-sessions'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { sid } from '@tests/fakes/session-id'

const linked = session({ id: 's1', location: 'background' })
const start = (fields: Partial<NextStart>): NextStart => ({
  phase: 'build',
  canStart: true,
  preferOpen: false,
  ...fields
})

describe('useTicketNextStep: der Start am Ticket', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function setup(next: NextStart | undefined, { busy = false, withTicket = true } = {}) {
    const sessionPanes = useSessionPanesStore()
    useSessionsStore().sessions = [linked]
    vi.spyOn(useWorkflowSessionsStore(), 'nextStart').mockReturnValue(next)
    const requestStart = vi.spyOn(useWorkflowBoardStore(), 'requestStart').mockImplementation(() => {})
    const openSession = vi.spyOn(sessionPanes, 'openSession').mockResolvedValue()
    const step = useTicketNextStep(shallowRef(withTicket ? ticket({ path: 't.md' }) : undefined), {
      closed: shallowRef(false),
      busy: shallowRef(busy)
    })
    return { step, requestStart, openSession }
  }

  it('öffnet die verknüpfte Session, wenn der Start sie vorzieht', () => {
    const { step, requestStart, openSession } = setup(
      start({ preferOpen: true, session: { id: sid('s1'), status: linked.status } })
    )
    step.primary()
    expect(openSession).toHaveBeenCalledWith(linked)
    expect(requestStart).not.toHaveBeenCalled()
  })

  it('startet sonst, mit Alt in den Dialog „Neue Session“ (session-templates/11)', () => {
    const { step, requestStart, openSession } = setup(start({}))
    step.primary(true)
    expect(requestStart).toHaveBeenCalledWith('t.md', true)
    expect(openSession).not.toHaveBeenCalled()
  })

  it('tut nichts ohne Ticket, beim Arbeiten oder wenn kein Start möglich ist', () => {
    for (const [next, flags] of [
      [start({}), { withTicket: false }],
      [start({}), { busy: true }],
      [start({ canStart: false }), {}],
      [undefined, {}]
    ] as const) {
      setActivePinia(createPinia())
      const { step, requestStart, openSession } = setup(next, flags)
      step.primary()
      expect(requestStart).not.toHaveBeenCalled()
      expect(openSession).not.toHaveBeenCalled()
    }
  })
})
