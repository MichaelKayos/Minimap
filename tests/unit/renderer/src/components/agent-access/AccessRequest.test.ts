import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { agentAccess } from '@src/shared/contract/agent-access'
import { Failed } from '@src/shared/failure'
import OperationStack from '@src/renderer/src/components/frame/OperationStack.vue'
import { codex, requestOf, reviewer } from './access-builders'

function mountStack(requests = [requestOf()], attach = false) {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [], requests }))
  const grant = vi.fn(() => ({ ok: true as const }))
  const decline = vi.fn(() => undefined)
  api.answer(agentAccess.grant, grant)
  api.answer(agentAccess.decline, decline)
  const mounted = mountWithApp(OperationStack, { api, attach })
  return { ...mounted, api, grant, decline }
}

it('zeigt die Anfrage leise im Stapel: Aufrufer, Ordner, Zeit, Stufe vorgewählt, Frist 15 Min.; kein Fokus', async () => {
  const { wrapper } = mountStack()
  await flushPromises()
  const card = wrapper.get('[data-access-request]')
  expect(card.attributes('role')).toBe('region')
  expect(card.text()).toContain('Zugriff erteilen')
  expect(card.get('.caller').text()).toBe('codex')
  expect(card.findAll('[data-access-levels] button').map((b) => [b.text(), b.attributes('aria-pressed')])).toEqual([
    ['Ansicht', 'false'],
    ['Sehen', 'false'],
    ['Steuern', 'true']
  ])
  expect(card.get('[data-access-terms] button[aria-pressed="true"]').text()).toBe('15 Min.')
  expect(document.activeElement).not.toBe(card.element)
  wrapper.unmount()
})

it('Erteilen mit niedrigerer Stufe und gewählter Frist; Ansicht ohne Frist', async () => {
  const { wrapper, grant } = mountStack()
  await flushPromises()
  const levels = wrapper.findAll('[data-access-levels] button')
  await levels[1]!.trigger('click')
  await wrapper.findAll('[data-access-terms] button')[1]!.trigger('click')
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(grant).toHaveBeenCalledWith({ holder: codex, level: 'see', duration: '1h' })
  await levels[0]!.trigger('click')
  // Ansicht ohne Frist: die Zeile bleibt leer stehen, damit die Stufen beim Umschalten nicht springen.
  expect(wrapper.get('[data-access-terms]').element.parentElement!.classList).toContain('hidden')
  expect(wrapper.findAll('dt.hidden').map((dt) => dt.text())).toEqual(['Frist'])
  await levels[1]!.trigger('click')
  expect(wrapper.find('.hidden').exists()).toBe(false)
  wrapper.unmount()
})

it('eine Anfrage um die Ansicht hat keine Zeile für die Frist', async () => {
  const { wrapper } = mountStack([requestOf({ level: 'view' })])
  await flushPromises()
  expect(wrapper.find('[data-access-terms]').exists()).toBe(false)
  expect(wrapper.get('.level').text()).toBe('Ansicht')
  wrapper.unmount()
})

it('schlägt Erteilen fehl, bleibt die Karte und nennt den Grund; der nächste Erfolg nimmt ihn weg', async () => {
  const { wrapper, api } = mountStack()
  let fail = true
  api.answer(agentAccess.grant, () => {
    if (fail) throw new Failed('busy', 'Gerade belegt')
    return { ok: true as const }
  })
  await flushPromises()
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-access-request] .failure').text()).toBe('Gerade belegt')
  fail = false
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(wrapper.find('[data-access-request] .failure').exists()).toBe(false)
  wrapper.unmount()
})

it('der Grund eines Fehlschlags steht nur auf der Karte seines Aufrufers', async () => {
  const { wrapper, api } = mountStack([requestOf(), requestOf({ holder: reviewer, name: 'reviewer', level: 'see' })])
  api.answer(agentAccess.decline, () => {
    throw new Failed('busy', 'Gerade belegt')
  })
  await flushPromises()
  await wrapper.get('button.quiet').trigger('click')
  await flushPromises()
  expect(wrapper.get('.failure').text()).toBe('Gerade belegt')
  api.emit('agentAccess.changed', {
    grants: [],
    requests: [requestOf({ holder: reviewer, name: 'reviewer', level: 'see' })]
  })
  await flushPromises()
  expect(wrapper.get('.caller').text()).toBe('reviewer')
  expect(wrapper.find('.failure').exists()).toBe(false)
  wrapper.unmount()
})

it('hatte die Karte den Fokus, geht er nach „Ablehnen“ auf die nächste Karte', async () => {
  const { wrapper, api } = mountStack([requestOf(), requestOf({ name: 'gemini', level: 'see' })], true)
  await flushPromises()
  const card = wrapper.get<HTMLElement>('[data-access-request]')
  card.element.focus()
  expect(document.activeElement).toBe(card.element)
  await wrapper.get('button.quiet').trigger('click')
  api.emit('agentAccess.changed', { grants: [], requests: [requestOf({ name: 'gemini', level: 'see' })] })
  await flushPromises()
  expect(wrapper.get('.caller').text()).toBe('gemini')
  expect(document.activeElement).toBe(wrapper.get('[data-access-request]').element)
  wrapper.unmount()
})

it('Ablehnen; bei mehreren Anfragen zählt der Kopf, die nächste folgt nach dem neuen Stand', async () => {
  const { wrapper, decline, api } = mountStack([requestOf(), requestOf({ name: 'gemini', level: 'see' })])
  await flushPromises()
  expect(wrapper.get('.count').text()).toBe('1 von 2')
  await wrapper.get('button.quiet').trigger('click')
  await flushPromises()
  expect(decline).toHaveBeenCalledWith({ holder: codex })
  api.emit('agentAccess.changed', { grants: [], requests: [requestOf({ name: 'gemini', level: 'see' })] })
  await flushPromises()
  expect(wrapper.get('.caller').text()).toBe('gemini')
  expect(wrapper.find('.count').exists()).toBe(false)
  api.emit('agentAccess.changed', { grants: [], requests: [] })
  await flushPromises()
  expect(wrapper.find('aside').exists()).toBe(false)
  wrapper.unmount()
})
