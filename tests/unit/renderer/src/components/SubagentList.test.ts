import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../mount'
import type { Subagent } from '../../../../../src/shared/session'
import SubagentList from '../../../../../src/renderer/src/components/SubagentList.vue'

const hostile = '<img src=x onerror="document.title=1">'
const subagents: Subagent[] = [
  { id: 'a1', name: 'Explore · Dateien suchen', status: 'running' },
  { id: 'a2', name: hostile, status: 'finished' },
  { id: 'a3', name: '', status: 'unknown' }
]

describe('SubagentList', () => {
  it('zeigt je Subagent Name und Status mit der Klasse des Status', () => {
    const { wrapper } = mountWithApp(SubagentList, { props: { subagents } })
    const list = wrapper.get('ul.subagents')
    expect(list.attributes('aria-label')).toBe('Subagents')
    const rows = list.findAll('li').map((li) => [li.get('.name').text(), li.get('.state').text(), li.get('.state').classes()])
    expect(rows).toEqual([
      ['Explore · Dateien suchen', 'läuft', ['state', 'subagent-running']],
      [hostile, 'fertig', ['state', 'subagent-finished']],
      ['Subagent', 'unbekannt', ['state', 'subagent-unknown']]
    ])
    expect(list.get('.state').attributes('title')).toBe('Subagent-Status')
    expect(list.get('.name').attributes('title')).toBe('Explore · Dateien suchen')
  })

  it('zeigt den Namen vom Model nur als Text: kein `<img>`', () => {
    const { wrapper } = mountWithApp(SubagentList, { props: { subagents } })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.findAll('.name')[1]!.element.textContent).toBe(hostile)
  })

  it('ohne Subagents keine Liste, auch kein „keine Subagents“', () => {
    expect(mountWithApp(SubagentList, { props: { subagents: [] } }).wrapper.find('ul').exists()).toBe(false)
    expect(mountWithApp(SubagentList, { props: {} }).wrapper.find('ul').exists()).toBe(false)
  })

  it('als Zeile in der Leseansicht', () => {
    const { wrapper } = mountWithApp(SubagentList, { props: { subagents, row: true } })
    expect(wrapper.get('ul').classes()).toContain('row')
  })
})
