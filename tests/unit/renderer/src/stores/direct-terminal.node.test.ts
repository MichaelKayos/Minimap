import { usePersonalTargetStore } from '@src/renderer/src/stores/personal-target'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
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

it('übergibt die Cloud-Aktion unverändert an den Fenstervertrag', async () => {
  setActivePinia(createPinia())
  const agent = targets.direct.instanceId
  const cloud = { kind: 'codex-status', task: 'task_123' } as const
  fakeApi().answer(shell.startAgent, () => ({ value: { shellId: 'agent-cloud-test', agent, folder: '/a' } }))
  expect(await useShellsStore().startAgent({ instanceId: agent, prompt: '', cloud })).toEqual({ value: true })
  expect(fakeApi().shell.startAgent).toHaveBeenCalledWith({ instanceId: agent, prompt: '', cloud })
})

it('erhält bei Cloud-Aufträgen die Absage des Projekts', async () => {
  setActivePinia(createPinia())
  fakeApi().answer(shell.startAgent, () => ({ reason: 'permission-required' }))
  const request = { instanceId: 'claude', prompt: 'Lies', cloud: { kind: 'claude-start' } } as const
  expect(await useShellsStore().startAgent(request)).toEqual({ reason: 'permission-required' })
})

it('behält das Ergebnis des Cloud-Terminals auch nach erfolgreichem Ende', async () => {
  setActivePinia(createPinia())
  const shells = useShellsStore()
  const id = 'agent-cloud-123'
  await shells.attachAgent({ shellId: id, folder: '/repo', agent: 'codex' })
  shells.exited(id, { kind: 'exited', code: 0, beforeOutput: false, killed: false })
  expect(shells.byId(id)?.state).toBe('ended')
})

it('unterscheidet die abgebrochene Ordnerwahl von einer fehlenden Antwort', async () => {
  setActivePinia(createPinia())
  const store = useShellsStore()
  const request = { instanceId: 'claude', prompt: 'Lies', cloud: { kind: 'claude-start' } } as const
  vi.spyOn(usePersonalTargetStore(), 'destination').mockResolvedValueOnce(null)
  expect(await store.startAgent(request)).toEqual({ reason: 'cancelled' })
  expect(fakeApi().shell.startAgent).not.toHaveBeenCalled()
  fakeApi().answer(shell.startAgent, () => {
    throw new Error('Antwort fehlt')
  })
  expect(await store.startAgent(request)).toEqual({ reason: 'unknown' })
})
