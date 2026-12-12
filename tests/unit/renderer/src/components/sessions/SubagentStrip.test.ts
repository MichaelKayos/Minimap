import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Subagent } from '@src/shared/session'
import SubagentStrip from '@src/renderer/src/components/sessions/SubagentStrip.vue'

const subagents: Subagent[] = [
  { id: 'a', name: 'general-purpose · Review Tickets', status: 'finished' },
  { id: 'b', name: 'general-purpose · Critique A', status: 'running' },
  { id: 'c', name: 'Explore', status: 'finished' }
]

describe('SubagentStrip', () => {
  it('lässt die laufenden sichtbar und blendet die übrigen über den Knopf ein und aus', async () => {
    const { wrapper } = mountWithApp(SubagentStrip, { props: { subagents }, attach: true })
    expect(wrapper.get('.count').text()).toBe('3 Subagents')
    const running = wrapper.findAll('.running li')
    expect(running.map((li) => li.get('.name').text())).toEqual(['Critique A'])
    expect(running[0]!.attributes('title')).toBe('general-purpose · Critique A')
    const disclosure = wrapper.get('button')
    const others = wrapper.get('.others')
    expect(disclosure.text()).toBe('2 fertig')
    expect(disclosure.attributes('aria-controls')).toBe(others.attributes('id'))
    expect(disclosure.attributes('aria-expanded')).toBe('false')
    expect(others.isVisible()).toBe(false)

    await disclosure.trigger('click')
    expect(disclosure.attributes('aria-expanded')).toBe('true')
    expect(others.isVisible()).toBe(true)
    expect(others.findAll('li .name').map((name) => name.text())).toEqual(['Review Tickets', 'Explore'])
    expect(running[0]!.isVisible()).toBe(true)

    await disclosure.trigger('click')
    expect(others.isVisible()).toBe(false)
  })

  it('sagt „weitere“, wenn nicht alle übrigen fertig sind, und zeigt ohne Subagents nichts', () => {
    const mixed = mountWithApp(SubagentStrip, {
      props: { subagents: [...subagents, { id: 'd', name: 'x', status: 'unknown' }] }
    })
    expect(mixed.wrapper.get('button').text()).toBe('3 weitere')
    expect(
      mountWithApp(SubagentStrip, { props: { subagents: [] } })
        .wrapper.find('.strip')
        .exists()
    ).toBe(false)
  })
})
