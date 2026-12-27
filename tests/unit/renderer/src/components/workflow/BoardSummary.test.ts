import { describe, expect, it } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import BoardSummary from '@src/renderer/src/components/workflow/BoardSummary.vue'
import { seedWorkflow } from './test-support'

/** Das Wort „Autopilot“ im Kopf des Boards (workflow-board/62, Q105): hinter den Zählern, nur bei markiertem Feature. */

function mountSummary(autopilot: boolean, sunset = false) {
  const { pinia } = seedWorkflow({
    featureId: 'alpha',
    snapshot: { features: [feature({ id: 'alpha', autopilot, sunset })], tickets: [ticket()] }
  })
  return mountWithApp(BoardSummary, {
    pinia,
    props: { attention: undefined, counts: { open: 1, blocked: 0, closed: 0, archived: 0 }, shown: 1 }
  }).wrapper
}

describe('BoardSummary', () => {
  it('nennt „Autopilot“ hinter den Zählern, wenn das Feature markiert ist', () => {
    const wrapper = mountSummary(true)
    const word = wrapper.get('.summary + .quiet-badge')
    expect(word.text()).toBe('Autopilot')
  })

  it('ohne Markierung steht das Wort nicht da', () => {
    const wrapper = mountSummary(false)
    expect(wrapper.find('.quiet-badge').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Autopilot')
  })

  it('steht bei einem eingestellten Feature nicht da, auch wenn die Markierung noch dasteht', () => {
    const wrapper = mountSummary(true, true)
    expect(wrapper.find('.quiet-badge').exists()).toBe(false)
  })
})
