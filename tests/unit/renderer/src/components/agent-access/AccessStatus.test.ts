import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { agentAccess } from '@src/shared/contract/agent-access'
import AccessStatus from '@src/renderer/src/components/agent-access/AccessStatus.vue'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { Failed } from '@src/shared/failure'
import { codex, grantOf, requestOf, reviewer } from './access-builders'

it('ohne Zugriff und ohne Anfrage steht nichts da; die Ansicht eigener Agenten zählt nicht', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [grantOf({ holder: reviewer, level: 'view' })], requests: [] }))
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  expect(wrapper.find('[data-access-status]').exists()).toBe(false)
  wrapper.unmount()
})

it('nennt als Wort, wer steuert, „+n“, die Anfrage ohne Farbe davor, und die Liste mit Beenden', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({
    grants: [
      grantOf({ name: 'codex', level: 'view' }),
      grantOf({ holder: reviewer, name: 'reviewer', level: 'control' })
    ],
    requests: [requestOf({ name: 'gemini' })]
  }))
  const revoke = vi.fn(() => undefined)
  const revokeAll = vi.fn(() => undefined)
  api.answer(agentAccess.revoke, revoke)
  api.answer(agentAccess.revokeAll, revokeAll)
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  expect(wrapper.get('.asking').text()).toBe('gemini fragt an')
  expect(wrapper.get('.word').text()).toBe('reviewer steuert+1')
  expect(wrapper.get('.word').attributes('popovertarget')).toBeTruthy()
  // Die Liste öffnet links neben der Karte der Anfrage, die Knöpfe im Feld bleiben klein (Clickdummy 04).
  expect(wrapper.get('.access-popover').attributes()).toHaveProperty('data-beside-request')
  expect(wrapper.get('[data-access-list] button').classes()).toContain('small')
  const rows = wrapper.findAll('[data-access-list] li')
  expect(rows.map((row) => row.get('.access-word').text())).toEqual(['reviewer steuert', 'codex liest mit'])
  await rows[1]!.get('button').trigger('click')
  await flushPromises()
  expect(revoke).toHaveBeenCalledWith({ holder: codex })
  await wrapper.get('header button').trigger('click')
  await flushPromises()
  expect(revokeAll).toHaveBeenCalled()
  wrapper.unmount()
})

it('wird es eng, kürzt sich nur der Name: das Verb steht in eigenem Teil, das ganze Wort im Tooltip', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({
    grants: [grantOf({ name: 'Codex Desktop', level: 'view' })],
    requests: [requestOf({ name: 'Codex Desktop' })]
  }))
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  for (const [selector, verb] of [
    ['.asking', ' fragt an'],
    ['.word', ' liest mit']
  ] as const) {
    const button = wrapper.get(selector)
    expect(button.get('.name').text()).toBe('Codex Desktop')
    expect(button.get('.verb').element.textContent).toBe(verb)
    expect(button.attributes('title')).toBe(`Codex Desktop${verb}`)
  }
  expect(wrapper.get('.asking').element.textContent).toBe('Codex Desktop fragt an')
  wrapper.unmount()
})

it('sagt eine neue Anfrage und danach den erteilten Zugriff im Live-Bereich an', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [], requests: [] }))
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  api.emit('agentAccess.changed', { grants: [], requests: [requestOf({ name: 'codex' })] })
  await flushPromises()
  expect(liveText.value).toBe('codex fragt an')
  api.emit('agentAccess.changed', { grants: [grantOf({ name: 'codex', level: 'see' })], requests: [] })
  await flushPromises()
  expect(liveText.value).toBe('codex sieht mit')
  wrapper.unmount()
})

it('schlägt „Beenden“ fehl, nennt die Liste den Grund', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [grantOf({ name: 'codex', level: 'see' })], requests: [] }))
  api.answer(agentAccess.revoke, () => {
    throw new Failed('busy', 'Gerade belegt')
  })
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  await wrapper.get('[data-access-list] li button').trigger('click')
  await flushPromises()
  expect(wrapper.get('.access-failure').text()).toBe('Gerade belegt')
  wrapper.unmount()
})

it('nach „Alle beenden“ geht der Fokus aus dem verschwundenen Feld auf das Wort der Anfrage', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({
    grants: [grantOf({ name: 'codex' })],
    requests: [requestOf({ name: 'gemini' })]
  }))
  api.answer(agentAccess.revokeAll, () => undefined)
  const { wrapper } = mountWithApp(AccessStatus, { api, attach: true })
  await flushPromises()
  const endAll = wrapper.get<HTMLButtonElement>('.access-popover header button')
  endAll.element.focus()
  await endAll.trigger('click')
  api.emit('agentAccess.changed', { grants: [], requests: [requestOf({ name: 'gemini' })] })
  await flushPromises()
  expect(wrapper.find('.word').exists()).toBe(false)
  expect(document.activeElement).toBe(wrapper.get('.asking').element)
  wrapper.unmount()
})

it('nach „Beenden“ in der Liste geht der Fokus auf den Eintrag daneben, nicht aus der Liste', async () => {
  const api = createFakeApi()
  const both = [
    grantOf({ name: 'codex', level: 'control' }),
    grantOf({ holder: reviewer, name: 'reviewer', level: 'see' })
  ]
  api.answer(agentAccess.list, () => ({ grants: both, requests: [requestOf({ name: 'gemini' })] }))
  api.answer(agentAccess.revoke, () => undefined)
  const { wrapper } = mountWithApp(AccessStatus, { api, attach: true })
  await flushPromises()
  const first = wrapper.get<HTMLButtonElement>('[data-access-list] li button')
  first.element.focus()
  await first.trigger('click')
  api.emit('agentAccess.changed', { grants: [both[1]!], requests: [requestOf({ name: 'gemini' })] })
  await flushPromises()
  expect(document.activeElement).toBe(wrapper.get('[data-access-list] li button').element)
  wrapper.unmount()
})

it('ohne offene Anfrage öffnet die Liste an ihrem Platz unten rechts', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [grantOf({ name: 'codex', level: 'view' })], requests: [] }))
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  expect(wrapper.get('.access-popover').attributes()).not.toHaveProperty('data-beside-request')
  wrapper.unmount()
})

it('hört, solange die Statusleiste steht, auf das, was ein Agent zeigen will (agenten-zugriff/10)', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [], requests: [] }))
  const steer = () =>
    api.emit('view.steer', {
      requestId: 1,
      action: { kind: 'highlight', ticket: 'fehlt.md' },
      caller: { holder: codex, name: 'Codex' },
      focused: true,
      until: Date.now() + 9_000
    })
  const { wrapper } = mountWithApp(AccessStatus, { api })
  await flushPromises()
  steer()
  await flushPromises()
  expect(api.view.steered.mock.calls).toEqual([[{ requestId: 1, answer: 'not-found' }]])
  wrapper.unmount()
  steer()
  await flushPromises()
  expect(api.view.steered).toHaveBeenCalledOnce()
})
