import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import WorkflowView from '@src/renderer/src/components/workflow/WorkflowView.vue'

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
  it('zeigt die Übersicht', async () => {
    const { wrapper } = mountWithApp(WorkflowView, { stubs })
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    expect(wrapper.find('.feature-list-stub').exists()).toBe(true)
    expect(wrapper.find('.board-stub').exists()).toBe(false)
  })

  it('zeigt Board und Details nebeneinander, mit offenem Ticket breiter', async () => {
    const { wrapper } = mountWithApp(WorkflowView, { stubs })
    const workflow = useWorkflowStateStore()
    useWorkflowNavigationStore().showBoard('alpha')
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
    useWorkflowDialogsStore().show({ kind: 'new-bug' })
    await flushPromises()
    expect(wrapper.findAll('.new-ticket-stub').map((one) => one.attributes('data-bug'))).toEqual(['true'])
  })
})
