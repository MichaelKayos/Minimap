import { flushPromises } from '@vue/test-utils'
import { expect, it, onTestFinished } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ProjectMap from '@src/renderer/src/components/project-map/ProjectMap.vue'
import { projectMap } from '@src/shared/contract/project-map'
import type { MapData } from '@src/shared/project-map'
import { indexMap, layoutMap, lineage } from '@src/renderer/src/project-map/layout'

function sample(): MapData {
  return {
    folded: { a: 3 },
    dropped: 2,
    nodes: [
      { id: 'i', stage: 'idea', title: 'Idee', status: 'pursued' },
      { id: 'a', stage: 'feature', title: 'Alpha', ideas: ['i'] },
      { id: 'a/1', stage: 'ticket', title: 'Aufgabe', number: '1', feature: 'a', column: 'ready' },
      { id: 's', stage: 'session', title: 'Eins', ticket: 'a/1', provider: 'codex', status: 'free' },
      {
        id: 'f',
        stage: 'session',
        title: 'Zwei',
        ticket: 'a/1',
        provider: 'lokal',
        status: 'needs-you',
        from: { session: 's', how: 'fork' }
      },
      { id: 'e', stage: 'session', title: 'Drei', ticket: 'a/1', provider: 'gemini', status: 'ended' },
      { id: 'w', stage: 'worktree', title: 'branch', session: 'f', state: 'clean' },
      { id: 'p', stage: 'pr', title: 'Änderung', worktree: 'w', number: 1, asOf: '10:23', state: 'ci-red', stale: true }
    ]
  }
}
async function setup(list = false, data = sample()) {
  const api = createFakeApi()
  api.answer(projectMap.show, () => data)
  api.answer(projectMap.hide, () => undefined)
  const { wrapper } = mountWithApp(ProjectMap, { api, props: { list } })
  onTestFinished(() => wrapper.unmount())
  await flushPromises()
  return wrapper
}

it('zeigt Linien zur Auswahl, öffnet das Studio und stellt beim Ausblenden dieselbe Auswahl wieder her', async () => {
  const w = await setup()
  expect(w.findAll('.node[tabindex="0"]')).toHaveLength(1)
  const feature = w.get('[data-id="a"]')
  expect(feature.attributes('aria-label')).toContain('Alpha')
  await feature.trigger('click')
  await flushPromises()
  expect(w.find('.edges path').exists()).toBe(true)
  await w.get('.map-details .button:not(.primary)').trigger('click')
  expect(w.emitted('studio')?.[0]?.[0]).toMatchObject({ id: 'a' })
  await w.setProps({ hidden: true })
  await w.setProps({ hidden: false })
  await flushPromises()
  expect(w.get('[data-id="a"]').attributes('aria-pressed')).toBe('true')
  await w.get('.project-map').trigger('keydown', { key: 'n' })
  expect(w.get('[data-id="f"]').attributes('aria-label')).toContain('lokal')
  expect(w.get('.map-details').text()).toContain('Zwei')
  expect(w.text()).toContain('10:23')
  await w.get('[data-id="w"]').trigger('dblclick')
  expect(w.emitted('open')?.[0]?.[0]).toMatchObject({ id: 'w' })
})

it('navigiert mit einem Tabstopp durch die Ebenen der Liste', async () => {
  const w = await setup(true)
  const table = w.get('[role="treegrid"]')
  const key = (value: string) => table.trigger('keydown', { key: value })
  const tab = () => w.get('tr[tabindex="0"]')
  expect(w.findAll('tr[tabindex="0"]')).toHaveLength(1)
  expect(tab().attributes('aria-expanded')).toBe('true')
  await key('ArrowLeft')
  expect(tab().attributes('aria-expanded')).toBe('false')
  await key('ArrowRight')
  await key('ArrowRight')
  expect(tab().attributes('aria-level')).toBe('2')
  await key('ArrowDown')
  await key('Enter')
  expect(tab().attributes('aria-selected')).toBe('true')
  expect(tab().text()).toContain('1 beendet')
  expect(table.text()).toContain('2 verworfen')
  await key('ArrowUp')
  expect(tab().attributes('aria-level')).toBe('2')
})

it('faltet 150 Sessions auf 24 Bahnen stabil auf höchstens drei je Ticket', () => {
  const data: MapData = { folded: {}, nodes: [] }
  for (let i = 0; i < 24; i++)
    data.nodes.push(
      { stage: 'idea', id: 'i' + i, title: 'Idee', status: 'pursued' },
      { stage: 'feature', id: 'f' + i, title: 'Feature', ideas: ['i' + i] },
      { stage: 'ticket', id: 't' + i, feature: 'f' + i, title: 'Ticket', number: '1', column: 'build' }
    )
  for (let i = 0; i < 150; i++)
    data.nodes.push({
      stage: 'session',
      id: 's' + i,
      title: 'Session',
      provider: 'claude',
      ticket: 't' + (i % 24),
      status: 'running'
    })
  const index = indexMap(data)
  const layout = layoutMap(index, data, 'in', '')
  expect(layout.lanes).toHaveLength(24)
  expect(layout.cells.session?.filter((c) => c.kind === 'node')).toHaveLength(72)
  expect(lineage(index, 's149').origin.map((n) => n.stage)).toEqual(['idea', 'feature', 'ticket'])
})

it('folgt im Raster Herkunft und Folgen und erreicht jede Spalte mit einem Tabstopp', async () => {
  const w = await setup()
  await w.get('.project-map').trigger('keydown', { key: '+' })
  const key = async (value: string) => {
    await w.get('.map-cells').trigger('keydown', { key: value })
    await flushPromises()
  }
  const tab = () => w.get('.node[tabindex="0"]').attributes('data-id')
  expect(tab()).toBe('i')
  await key('ArrowRight')
  expect(tab()).toBe('a')
  await key('ArrowRight')
  expect(tab()).toBe('a/1')
  await key('ArrowRight')
  expect(tab()).toBe('s')
  await key('ArrowDown')
  expect(tab()).toBe('f')
  await key('ArrowLeft')
  expect(tab()).toBe('s')
  await key('Enter')
  expect(w.get('.map-details').text()).toContain('Eins')
  expect(w.findAll('.node[tabindex="0"]')).toHaveLength(1)
  for (const node of w.findAll('.node')) expect(node.attributes('aria-label')).toBeTruthy()
  await key('Escape')
  expect(w.find('.map-details').exists()).toBe(false)
  await key('-')
  expect(w.findAll('.node[tabindex="0"]')).toHaveLength(1)
})

it('hält Verweise auf abgelöste Pull Requests ohne zweiten Knoten sichtbar', () => {
  const data = sample()
  data.nodes.push({ id: 'extra', stage: 'pr', worktree: '', number: 9, state: 'open', title: 'Alt', asOf: '10:23' })
  data.edges = [
    { from: 'a/1', to: 'extra', source: 'sessions' },
    { from: 'a/1', to: 'extra', source: 'branch' }
  ]
  const index = indexMap(data)
  expect(lineage(index, 'a').result.filter((n) => n.id === 'extra')).toHaveLength(1)
  expect(lineage(index, 'extra').origin.map((n) => n.id)).toEqual(['i', 'a', 'a/1'])
  expect(
    layoutMap(index, data, 'in', '').cells.pr?.filter((c) => c.kind === 'node' && c.node.id === 'extra')
  ).toHaveLength(1)
})

it('überspringt die gefaltete erste Session bei der Navigation und behält die Auswahl bei Aktualisierung', async () => {
  const data = sample()
  const ended = data.nodes.splice(5, 1)[0]!
  data.nodes.splice(3, 0, ended)
  const api = createFakeApi()
  api.answer(projectMap.show, () => data)
  api.answer(projectMap.hide, () => undefined)
  const { wrapper: w } = mountWithApp(ProjectMap, { api, props: {} })
  onTestFinished(() => w.unmount())
  await flushPromises()
  await w.get('.project-map').trigger('keydown', { key: '+' })
  await w.get('[data-id="a/1"]').trigger('click')
  const before = w.emitted('selected')?.length
  api.emit('projectMap.snapshot', structuredClone(data))
  await flushPromises()
  expect(w.emitted('selected')?.length).toBe(before)
  await w.get('.map-cells').trigger('keydown', { key: 'ArrowRight' })
  await flushPromises()
  expect(w.get('.node[tabindex="0"]').attributes('data-id')).toBe('s')
})

it('wechselt aus der Liste mit tiefer Auswahl nach Nah und bei Minus zum sichtbaren Feature', async () => {
  const w = await setup(true)
  await w.get('[data-id="f"]').trigger('click')
  const map = w.findAll('.actions button').find((button) => button.text().includes('Karte'))
  await map?.trigger('click')
  await flushPromises()
  expect(w.get('[data-id="f"]').attributes('aria-pressed')).toBe('true')
  await w.get('.project-map').trigger('keydown', { key: '-' })
  await flushPromises()
  expect(w.get('[data-id="a"]').attributes('aria-pressed')).toBe('true')
  expect(w.find('[data-id="s"]').exists()).toBe(false)
})
it('verliert weder ein Feature mit fehlender erster Idee noch einen Arbeitsstand beim Falten', async () => {
  const data = sample()
  const feature = data.nodes.find((node) => node.stage === 'feature')
  feature?.ideas.unshift('fehlt')
  data.nodes.push({
    id: 'extra',
    stage: 'pr',
    title: 'Neu',
    path: 'neu.md',
    number: 0,
    worktree: 'w',
    state: 'open',
    asOf: ''
  })
  data.nodes.push({ id: 'tree', stage: 'worktree', session: 'e', title: 'Beendeter Zweig', state: 'clean' })
  data.nodes.push({
    id: 'older',
    stage: 'pr',
    title: 'Offline',
    number: 2,
    worktree: 'tree',
    state: 'open',
    asOf: '2026-02-04T11:05:00Z'
  })
  const w = await setup(false, data)
  await w.get('[data-id="a"]').trigger('click')
  expect(w.get('.map-details').text()).toContain('Unbekannte Idee')
  await w.get('.project-map').trigger('keydown', { key: '+' })
  await w.get('[data-id="extra"]').trigger('dblclick')
  expect(w.emitted('open')?.[0]?.[0]).toMatchObject({ path: 'neu.md' })
  expect(w.text()).not.toContain('#0')
  expect(w.text()).toContain('Stand unbekannt')
  expect(w.text()).not.toContain('T11:05')
  await w.setProps({ list: true })
  expect(w.text()).toContain('Beendeter Zweig')
  expect(w.text()).toContain('Offline')
  expect(w.text()).toContain('Änderung')
})
