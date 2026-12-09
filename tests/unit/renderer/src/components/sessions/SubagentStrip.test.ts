import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { Subagent } from '../../../../../../src/shared/session'
import SubagentStrip from '../../../../../../src/renderer/src/components/sessions/SubagentStrip.vue'

const subagents: Subagent[] = [
  { id: 'a', name: 'general-purpose · Review Tickets', status: 'finished' },
  { id: 'b', name: 'general-purpose · Critique A', status: 'running' },
  { id: 'c', name: 'Explore', status: 'finished' }
]

describe('SubagentStrip', () => {
  it('nennt die Zahl, schreibt die laufenden ohne Typ aus und klappt die übrigen ein', () => {
    const { wrapper } = mountWithApp(SubagentStrip, { props: { subagents } })
    expect(wrapper.get('.count').text()).toBe('3 Subagents')
    const running = wrapper.findAll('.running li')
    expect(running.map((li) => li.get('.name').text())).toEqual(['Critique A'])
    expect(running[0]!.attributes('title')).toBe('general-purpose · Critique A')
    expect(wrapper.get('.others summary').text()).toBe('2 fertig')
    expect(wrapper.findAll('.others li .name').map((name) => name.text())).toEqual(['Review Tickets', 'Explore'])
  })

  it('sagt „weitere“, wenn nicht alle übrigen fertig sind, und zeigt ohne Subagents nichts', () => {
    const mixed = mountWithApp(SubagentStrip, {
      props: { subagents: [...subagents, { id: 'd', name: 'x', status: 'unknown' }] }
    })
    expect(mixed.wrapper.get('.others summary').text()).toBe('3 weitere')
    expect(
      mountWithApp(SubagentStrip, { props: { subagents: [] } })
        .wrapper.find('.strip')
        .exists()
    ).toBe(false)
  })
})
