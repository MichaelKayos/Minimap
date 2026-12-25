import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { shell } from '@src/shared/contract/shell'
import { targets } from '@src/shared/provider-settings'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'

it('öffnet die CLI als gehaltenes Terminal und ersetzt sie nach einem Fehler nie durch eine Shell', async () => {
  setActivePinia(createPinia())
  const store = useShellsStore()
  const id = 'agent-test'
  const agent = targets.direct.instanceId
  fakeApi().answer(shell.startAgent, () => ({ value: { shellId: id, agent, folder: '/a' } }))
  expect(await store.startAgent({ instanceId: agent, prompt: '', name: 'Review' })).toEqual({ value: true })
  expect(useViewStore().panes[0]?.content).toEqual({ kind: 'shell', shell: id })
  expect(store.byId(id)).toMatchObject({ agent, fromReload: true, name: 'Review' })
  store.ended(id, { kind: 'start-failed' })
  store.reopen(id)
  expect(store.byId(id)?.state).toBe('ended')
  fakeApi().answer(shell.startAgent, () => ({ reason: 'unavailable' }))
  expect(await store.startAgent({ instanceId: agent, prompt: '' })).toEqual({ reason: 'unavailable' })
  fakeApi().answer(shell.startAgent, () => ({ reason: 'flag-unknown' }))
  expect(await store.startAgent({ instanceId: agent, prompt: '' })).toEqual({ reason: 'flag-unknown' })
  expect(store.shells).toHaveLength(1)
})
