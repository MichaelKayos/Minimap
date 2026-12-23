import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { agentAccess } from '@src/shared/contract/agent-access'
import { Failed } from '@src/shared/failure'
import AccessSettings from '@src/renderer/src/components/agent-access/AccessSettings.vue'
import { codex, grantOf, reviewer } from './access-builders'

it('zeigt Aktiv und Vorab erteilt je Agent und Client; eigene Agenten ohne „Aus“; Ändern schreibt vorab', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.list, () => ({ grants: [grantOf({ preGranted: true })], requests: [] }))
  api.answer(agentAccess.preGrants, () => [
    { holder: reviewer, name: 'reviewer', level: 'off' },
    { holder: codex, name: 'codex', level: 'see' }
  ])
  const setPreGrant = vi.fn(() => undefined)
  api.answer(agentAccess.setPreGrant, setPreGrant)
  const { wrapper } = mountWithApp(AccessSettings, { api })
  await flushPromises()
  expect(wrapper.get('[data-access-list]').text()).toContain('vorab erteilt')
  // „Beenden“ so groß wie „Widerrufen“ der Client-Tokens darunter, nicht klein wie im Feld der Statusleiste.
  expect(wrapper.get('[data-access-list] button').classes()).toEqual(['button', 'quiet'])
  const [agents, clients] = wrapper.findAll('.pregrants')
  expect(agents!.get('h5').text()).toBe('Minimap-Agenten')
  expect(agents!.findAll('option').map((o) => o.text())).toEqual(['Ansicht', 'Sehen', 'Steuern'])
  expect((agents!.get('select').element as HTMLSelectElement).value).toBe('view')
  expect(clients!.findAll('option').map((o) => o.text())).toEqual(['Aus', 'Ansicht', 'Sehen', 'Steuern'])
  await clients!.get('select').setValue('control')
  await flushPromises()
  expect(setPreGrant).toHaveBeenCalledWith({ holder: codex, level: 'control' })
  wrapper.unmount()
})

it('schlägt Vorab erteilen fehl, zeigt die Auswahl wieder, was gilt, und darunter den Grund', async () => {
  const api = createFakeApi()
  api.answer(agentAccess.preGrants, () => [{ holder: codex, name: 'codex', level: 'see' }])
  api.answer(agentAccess.setPreGrant, () => {
    throw new Failed('busy', 'Gerade belegt')
  })
  const { wrapper } = mountWithApp(AccessSettings, { api })
  await flushPromises()
  await wrapper.get('select').setValue('control')
  await flushPromises()
  expect((wrapper.get('select').element as HTMLSelectElement).value).toBe('see')
  expect(wrapper.get('.failure').text()).toBe('Gerade belegt')
  wrapper.unmount()
})

it('ohne Agenten und Clients ein ruhiges Wort', async () => {
  const api = createFakeApi()
  const { wrapper } = mountWithApp(AccessSettings, { api })
  await flushPromises()
  expect(wrapper.text()).toContain('Keine Agenten oder Clients')
  expect(wrapper.text()).toContain('Kein Zugriff')
  wrapper.unmount()
})
