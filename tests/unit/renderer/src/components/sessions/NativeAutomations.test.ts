import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { contract } from '@src/shared/contract'
import { instanceId } from '@src/shared/sessions/provider-target'
import { automation } from '@src/shared/sessions/native-automation'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { targets } from '@src/shared/provider-settings'
import { useNativeAutomations } from '@src/renderer/src/stores/native-automations'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import NativeAutomations from '@src/renderer/src/components/sessions/NativeAutomations.vue'
import { effectScope } from 'vue'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const id = 'da2661d0-561c-4aaa-a734-02d03ee69b82'
const sample = parse(automation, {
  sessionId,
  id,
  revision: 1,
  next: Date.now(),
  enabled: true,
  config: { kind: 'tickets', minutes: 60, instruction: 'Test' },
  last: { id, state: 'findings', at: Date.now(), partial: false, items: ['ticket.md · Fehler'] }
})
async function setup(existing = true) {
  const snapshot = parse(nativeSnapshot, {
    sessionId,
    phase: 'free',
    providerId: 'claude',
    threadId: 'one',
    accountId: 'user',
    sequence: 0,
    lastRun: null
  })
  const draft = newDraft()
  draft.text = 'Start'
  const result = mountWithApp(NativeAutomations, {
    attach: true,
    props: { title: 'Test', cwd: '/repo', snapshot, draft, disabled: false },
    api: {
      native: {
        automations: vi.fn().mockResolvedValue({ value: existing ? [sample] : [] }),
        automation: vi.fn().mockResolvedValue({ value: [sample] }),
        connection: vi.fn().mockResolvedValue({ state: 'ready', subscription: true, accountId: 'user' }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed', sandbox: 'confirmed' }
          }
        }),
        gitStatus: vi
          .fn()
          .mockResolvedValue({ value: { repository: 'demo/app', branch: 'work', base: 'main', bases: ['main'] } })
      },
      providers: { targets: vi.fn().mockResolvedValue([targets.chat, targets.claudeChat, targets.background]) }
    }
  })
  await flushPromises()
  return { ...result, draft }
}
it('hängt genau den ausgewählten Folgeauftrag an den vorhandenen Entwurf an', async () => {
  const { wrapper, draft, api } = await setup()
  await wrapper.get('li button').trigger('click')
  expect(wrapper.emitted('close')).toHaveLength(1)
  expect(draft.text).toBe('Start\n\nTest\n\nticket.md · Fehler')
  expect(api.native.start).not.toHaveBeenCalled()
  expect(api.native.automation).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('fordert eine ausdrückliche Auswahl von Anbieter und Umfang und bindet Änderungen erneut an die Zustimmung', async () => {
  const { wrapper, api } = await setup(false)
  await wrapper.get('.new').trigger('click')
  await flushPromises()
  const submit = wrapper.get('button[type=submit]')
  expect(submit.attributes('disabled')).toBeDefined()
  await wrapper.get('select').setValue('agent')
  await wrapper.get('.choices select').setValue('codex')
  await flushPromises()
  await wrapper.get('textarea').setValue('Prüfen')
  const confirm = wrapper.get('input')
  await confirm.setValue(true)
  expect(submit.attributes('disabled')).toBeUndefined()
  await wrapper.get('textarea').setValue('Noch einmal')
  expect(submit.attributes('disabled')).toBeDefined()
  await confirm.setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.automation).toHaveBeenCalledWith(
    expect.objectContaining({
      sessionId,
      confirmed: true,
      config: {
        kind: 'agent',
        providerId: 'codex',
        model: 'm',
        accountId: 'user',
        profile: 'read-only',
        minutes: 1440,
        instruction: 'Noch einmal'
      }
    })
  )
  expect(api.native.start).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('bindet einen neuen Auftrag an das Standardkonto des Ordners (mehrere-konten/08)', async () => {
  const { wrapper, api } = await setup(false)
  api.answer(contract.providers.preferences, () => ({
    value: {
      primary: targets.background,
      folder: null,
      last: null,
      remember: false,
      disabled: [],
      file: null,
      policy: null,
      account: parse(instanceId, 'claude'),
      folderAccount: parse(instanceId, 'claude:arbeit')
    }
  }))
  await wrapper.get('.new').trigger('click')
  await flushPromises()
  await wrapper.get('select').setValue('agent')
  await wrapper.get('.choices select').setValue('claude')
  await flushPromises()
  expect(api.native.connection).toHaveBeenCalledExactlyOnceWith('claude:arbeit')
  await wrapper.get('textarea').setValue('Prüfen')
  await wrapper.get('input').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.automation).toHaveBeenCalledWith(
    expect.objectContaining({ config: expect.objectContaining({ providerId: 'claude:arbeit' }) })
  )
  wrapper.unmount()
})

it('zeigt den Zielzweig vor einer CI-Prüfung und verwendet nur die gewählte Quelle', async () => {
  const { wrapper, api } = await setup()
  await wrapper.get('.controls button:nth-child(3)').trigger('click')
  await flushPromises()
  await wrapper.get('select').setValue('ci')
  await flushPromises()
  expect(wrapper.text()).toContain('demo/app')
  await wrapper.get('input').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.automation).toHaveBeenCalledWith(
    expect.objectContaining({
      sessionId,
      id,
      revision: 1,
      config: { kind: 'ci', branch: 'work', repository: 'demo/app', base: 'main', minutes: 60, instruction: 'Test' }
    })
  )
  expect(api.native.gitAction).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('bestätigt das Löschen und sperrt eine überholte Bearbeitung', async () => {
  const { wrapper, api } = await setup()
  api.native.automation.mockResolvedValueOnce({ reason: 'busy' })
  await wrapper.get('.controls button:first-child').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('geändert')
  await wrapper.get('.controls button:last-child').trigger('click')
  expect(api.native.automation).toHaveBeenCalledTimes(1)
  await wrapper.get('.danger').trigger('click')
  expect(api.native.automation).toHaveBeenLastCalledWith({ sessionId, id, revision: 1, action: 'remove' })
  wrapper.unmount()
})
it('meldet eine ausstehende Entscheidung und beendet das Abonnement mit der Umgebung', async () => {
  const { wrapper, api } = await setup()
  const store = useNativeAutomations()
  const scope = effectScope()
  scope.run(store.follow)
  api.emit('native.automationNotice', { sessionId: sample.sessionId, kind: 'agent', state: 'waiting' })
  expect(useNoticesStore().ofKind('window')?.text).toContain('Entscheidung')
  expect(store.revision).toBe(1)
  scope.stop()
  expect(api.listeners('native.automationNotice')).toBe(0)
  wrapper.unmount()
})
it('nennt an einer wartenden Prüfung das ausgeschaltete Konto statt des Termins (mehrere-konten/23)', async () => {
  const { wrapper, api } = await setup()
  api.native.automations.mockResolvedValue({ value: [{ ...sample, hold: 'account-off' }] })
  await wrapper.get('header button').trigger('click')
  await flushPromises()
  expect(wrapper.get('article').text()).toContain('Konto in diesem Projekt aus')
  expect(wrapper.get('article').text()).not.toContain('Jetzt')
  api.native.automation.mockResolvedValue({ reason: 'account-off' })
  const pause = wrapper.findAll('.controls button').find((item) => item.text() === 'Pausieren')!
  await pause.trigger('click')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toBe('Konto in diesem Projekt aus')
  wrapper.unmount()
})
