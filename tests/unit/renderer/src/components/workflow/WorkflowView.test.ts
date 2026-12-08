import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import WorkflowView from '../../../../../../src/renderer/src/components/workflow/WorkflowView.vue'

const stubs = {
  FeatureList: { emits: ['back'], template: '<section class="feature-list-stub" @click="$emit(\'back\')" />' },
  WorkflowBoard: { template: '<section class="board-stub" />' },
  TicketDetails: { template: '<aside class="details-stub" />' },
  WorkflowConfigDialog: true,
  NewFeatureDialog: true,
  NewTicketDialog: { props: { bug: Boolean }, template: '<dialog class="new-ticket-stub" :data-bug="bug" />' },
  SunsetFeatureDialog: true,
  EditFeatureDialog: true,
  StartQuestionDialog: true
}

describe('WorkflowView', () => {
  it('zeigt die Übersicht und reicht „Zurück“ weiter', async () => {
    const { wrapper } = mountWithApp(WorkflowView, { stubs })
    useWorkflowStore().view = 'features'
    await flushPromises()
    await wrapper.get('.feature-list-stub').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
    expect(wrapper.find('.board-stub').exists()).toBe(false)
  })

  it('zeigt Board und Details nebeneinander, mit offenem Ticket breiter', async () => {
    const { wrapper } = mountWithApp(WorkflowView, { stubs })
    const workflow = useWorkflowStore()
    workflow.view = 'board'
    await flushPromises()
    expect(wrapper.find('.board-stub').exists()).toBe(true)
    expect(wrapper.find('.details-stub').exists()).toBe(true)
    expect(wrapper.get('.workflow').classes()).not.toContain('with-details')
    workflow.ticketPath = '.scratch/alpha/issues/02-t.md'
    await flushPromises()
    expect(wrapper.get('.workflow').classes()).toContain('with-details')
  })

  it('öffnet „Neues Ticket“ und „Neuer Bug“ als eigene Dialoge', async () => {
    const { wrapper } = mountWithApp(WorkflowView, { stubs })
    const workflow = useWorkflowStore()
    workflow.newBugOpen = true
    await flushPromises()
    expect(wrapper.findAll('.new-ticket-stub').map((one) => one.attributes('data-bug'))).toEqual(['true'])
  })
})
