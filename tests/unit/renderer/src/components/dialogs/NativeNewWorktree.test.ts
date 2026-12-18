import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { targets } from '@src/shared/provider-settings'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import { native } from '@src/shared/contract/native'
import { mountWithApp } from '@tests/unit/mount'
import NativeNewWorktree from '@src/renderer/src/components/dialogs/NativeNewWorktree.vue'
import { mountDialog, startButton } from './new-session-dialog-fakes'
it.each([targets.chat, targets.claudeChat])(
  'legt für $instanceId die Arbeitskopie einmal an und öffnet erst nach der Vorbereitung im bestätigten Ordner',
  async (target) => {
    const names = { path: '/linked', name: 'branch', branch: 'minimap/session-7f3a' }
    const form = { base: 'main', bases: ['main', 'develop'], dirty: true, short: '7f3a', names }
    const { wrapper, api } = await mountDialog(
      { name: '', prompt: 'Text', target: targets.background },
      {
        providers: { targets: async () => [targets.background, targets.chat, targets.claudeChat] },
        newSession: { worktreeForm: async () => form }
      }
    )
    const value = { snapshot: { accountId: parse(accountId, 'one') } }
    api.answer(native.capabilities, () => ({
      value: {
        version: '1',
        features: { stream: 'confirmed', sandbox: 'confirmed' },
        profiles: ['read-only'],
        models: [{ id: 'm', efforts: [], defaultEffort: null }]
      }
    }))
    api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))
    api.answer(native.folders, () => ({
      value: [
        { key: 'root', path: '/repo', busy: false },
        { key: 'linked', path: names.path, busy: false }
      ]
    }))
    api.answer(native.open, () => ({ reason: 'busy' }))
    api.newSession.provision.mockResolvedValue({
      ok: false,
      worktree: names.path,
      setup: ['npm ci'],
      setupOrigins: [{ file: 'package-lock.json', command: 'npm ci' }],
      failure: { kind: 'setup-approval', message: 'npm ci' }
    })
    api.git.prepareWorktree.mockResolvedValueOnce({ ok: false, reason: 'denied' }).mockResolvedValue({ ok: true })
    await wrapper.get('select.session-provider').setValue('codex')
    await flushPromises()
    await wrapper.get('select.session-provider').setValue(target.instanceId)
    await flushPromises()
    await wrapper.get('textarea').setValue('Auftrag')
    await wrapper.get('.new-chat-worktree').trigger('click')
    await wrapper.get('.worktree-base').setValue('develop')
    expect(wrapper.text()).toContain(names.branch)
    expect(startButton(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.get('.provision').trigger('click')
    await flushPromises()
    expect(api.newSession.provision).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: target.instanceId,
        worktree: expect.objectContaining({
          kind: 'new',
          base: 'develop',
          expected: { branch: names.branch, path: names.path }
        })
      })
    )
    expect(api.native.open).not.toHaveBeenCalled()
    expect(wrapper.get('pre').text()).toBe('npm ci')
    expect(wrapper.text()).toContain('package-lock.json')
    await wrapper.get('.provision').trigger('click')
    await flushPromises()
    expect(api.git.prepareWorktree).toHaveBeenCalledWith(
      expect.objectContaining({
        path: names.path,
        approved: ['npm ci'],
        chat: { providerId: target.instanceId, branch: names.branch }
      })
    )
    expect(wrapper.find('.new-tree [role=alert]').exists()).toBe(true)
    expect(api.native.open).not.toHaveBeenCalled()
    expect(startButton(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.get('.provision').trigger('click')
    await flushPromises()
    expect(api.newSession.provision).toHaveBeenCalledOnce()
    expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Auftrag')
    await startButton(wrapper).trigger('click')
    await flushPromises()
    expect(api.native.open).toHaveBeenCalledWith({ providerId: target.instanceId, folder: 'linked' })
    expect(api.newSession.start).not.toHaveBeenCalled()
    wrapper.unmount()
  }
)

it('übernimmt nach Abbruch auch eine verspätete Erfolgsmeldung nicht', async () => {
  const names = { path: '/linked', name: 'branch', branch: 'minimap/session-7f3a' }
  const { wrapper, api } = mountWithApp(NativeNewWorktree, {
    props: {
      provider: 'claude',
      base: 'main',
      pending: false,
      request: { kind: 'new', short: '7f3a', base: 'main' },
      info: { base: 'main', bases: ['main'], dirty: false, short: '7f3a', names }
    }
  })
  let finish!: () => void
  api.newSession.provision.mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ ok: true, path: names.path })
    })
  )
  api.newSession.cancel.mockResolvedValue(undefined)
  await wrapper.get('.provision').trigger('click')
  await wrapper.setProps({ pending: true })
  await wrapper.get('button').trigger('click')
  finish()
  await flushPromises()
  expect(api.newSession.cancel).toHaveBeenCalledOnce()
  expect(wrapper.emitted('use')).toBeUndefined()
  wrapper.unmount()
})
