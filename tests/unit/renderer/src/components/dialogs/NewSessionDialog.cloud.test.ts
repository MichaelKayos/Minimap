import { deferred } from '@tests/support/deferred'
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { de } from '@src/shared/i18n/de'
import { mountDialog, ticketPreset } from './new-session-dialog-fakes'

async function openCloud() {
  const { wrapper, pinia } = await mountDialog()
  const send = vi.spyOn(useShellsStore(pinia), 'startAgent').mockResolvedValue({ value: true })
  await wrapper.get('button.open-cloud').trigger('click')
  const cloud = wrapper.get('.cloud-session')
  return { wrapper, cloud, send, button: cloud.get('button.primary') }
}

it('übernimmt keinen lokalen Auftrag und startet weder über das Kürzel noch beim Zurückgehen', async () => {
  const { wrapper, pinia } = await mountDialog()
  const send = vi.spyOn(useShellsStore(pinia), 'startAgent')
  const draft = wrapper.get('textarea')
  await draft.setValue('Nur lokal')
  await wrapper.get('button.open-cloud').trigger('click')
  const cloud = wrapper.get('.cloud-session')
  const area = cloud.get('textarea')
  expect(area.element.value).toBe('')
  await area.trigger('keydown', { key: 'Enter', ctrlKey: true })
  await cloud.get('button.close').trigger('click')
  expect(draft.element.value).toBe('Nur lokal')
  expect(wrapper.emitted('start')).toBeUndefined()
  expect(send).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('bietet den getrennten Cloud-Start nicht für vorbelegte Ticketaktionen an', async () => {
  const { wrapper } = await mountDialog(ticketPreset)
  expect(wrapper.find('button.open-cloud').exists()).toBe(false)
  wrapper.unmount()
})

it('sendet den gewählten Codex-Auftrag erst nach Bestätigung mit Umgebung und Branch', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  expect(cloud.text()).toContain(de.sessionDialogs.cloud.transfer)
  const fields = cloud.findAll('input')
  await fields[0]!.setValue('env_4')
  await fields[1]!.setValue('arbeit/test')
  expect(button.attributes('disabled')).toBeDefined()
  await cloud.get('textarea').setValue('Lies die Anleitung')
  expect(send).not.toHaveBeenCalled()
  await button.trigger('click')
  await flushPromises()
  expect(send).toHaveBeenCalledExactlyOnceWith({
    instanceId: 'codex',
    prompt: 'Lies die Anleitung',
    cloud: { kind: 'codex-start', environment: 'env_4', branch: 'arbeit/test' }
  })
  expect(wrapper.emitted('cancel')).toHaveLength(1)
  wrapper.unmount()
})

it.each(['codex-status', 'codex-diff'])('gibt %s nur die Auftragskennung', async (kind) => {
  const { wrapper, cloud, send, button } = await openCloud()
  await cloud.get('textarea').setValue('Nicht senden')
  await cloud.get('select').setValue(kind)
  await cloud.get('input').setValue('task_7')
  await button.trigger('click')
  expect(send).toHaveBeenCalledExactlyOnceWith({ instanceId: 'codex', prompt: '', cloud: { kind, task: 'task_7' } })
  wrapper.unmount()
})

it('verbindet eine Claude-Adresse nur nach Wahl von Verbinden', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  const url = 'https://claude.ai/code/session_test'
  await cloud.get('select').setValue('claude-start')
  await cloud.get('textarea').setValue(url)
  expect(button.attributes('disabled')).toBeDefined()
  await cloud.get('select').setValue('claude-attach')
  await cloud.get('input').setValue('https://example.org')
  expect(button.attributes('disabled')).toBeDefined()
  await cloud.get('input').setValue(url)
  await button.trigger('click')
  expect(send).toHaveBeenCalledExactlyOnceWith({
    instanceId: 'claude',
    prompt: '',
    cloud: { kind: 'claude-attach', url }
  })
  wrapper.unmount()
})

it('lässt einen unklaren Claude-Start offen und sendet nicht erneut', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  send.mockResolvedValue({ reason: 'unknown' })
  await cloud.get('select').setValue('claude-start')
  await cloud.get('textarea').setValue('Lies')
  await button.trigger('click')
  await flushPromises()
  expect(cloud.get('[role=alert]').text()).toBe(de.sessionDialogs.cloud.unknown)
  expect(cloud.get('select').element.disabled).toBe(true)
  expect(cloud.get('textarea').element.readOnly).toBe(true)
  expect(button.attributes('disabled')).toBeDefined()
  await button.trigger('click')
  expect(send).toHaveBeenCalledExactlyOnceWith({
    instanceId: 'claude',
    prompt: 'Lies',
    cloud: { kind: 'claude-start' }
  })
  expect(wrapper.emitted('cancel')).toBeUndefined()
  wrapper.unmount()
})

it('behält den lokalen Entwurf auch nach einem erfolgreichen Cloud-Aufruf', async () => {
  const { wrapper, pinia } = await mountDialog()
  vi.spyOn(useShellsStore(pinia), 'startAgent').mockResolvedValue({ value: true })
  const draft = wrapper.get('textarea')
  await draft.setValue('Nur lokal')
  await wrapper.get('button.open-cloud').trigger('click')
  const cloud = wrapper.get('.cloud-session')
  await cloud.get('select').setValue('claude-start')
  await cloud.get('textarea').setValue('In der Cloud')
  await cloud.get('button.primary').trigger('click')
  await flushPromises()
  expect(wrapper.emitted('cancel')).toBeUndefined()
  expect(wrapper.find('.cloud-session').exists()).toBe(false)
  expect(draft.element.value).toBe('Nur lokal')
  wrapper.unmount()
})

it('zeigt eine eindeutige Absage der CLI und lässt die andere Aktion zu', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  send.mockResolvedValueOnce({ reason: 'program-incompatible' })
  await cloud.get('select').setValue('claude-start')
  await cloud.get('textarea').setValue('Lies')
  await button.trigger('click')
  await flushPromises()
  expect(cloud.get('[role=alert]').text()).toBe(de.failures.refusals['program-incompatible'])
  await cloud.get('select').setValue('codex-status')
  await cloud.get('input').setValue('task_1')
  expect(cloud.find('[role=alert]').exists()).toBe(false)
  expect(button.attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})

it.each(['permission-required', 'no-environment', 'no-folder', 'cancelled', 'unavailable'] as const)(
  'zeigt %s als eindeutige Absage',
  async (reason) => {
    const { wrapper, cloud, send, button } = await openCloud()
    send.mockResolvedValueOnce({ reason })
    await cloud.get('select').setValue('claude-start')
    await cloud.get('textarea').setValue('Lies')
    await button.trigger('click')
    await flushPromises()
    expect(cloud.get('[role=alert]').text()).toBe(de.sessionDialogs.cloud[reason])
    expect(button.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  }
)

it('behält beim Wechsel die Entwürfe der Anbieter getrennt', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  const select = cloud.get('select')
  await cloud.get('textarea').setValue('Nur für Codex')
  await select.setValue('claude-start')
  expect(cloud.get('textarea').element.value).toBe('')
  expect(button.attributes('disabled')).toBeDefined()
  await cloud.get('textarea').setValue('Nur für Claude')
  await select.setValue('codex-start')
  expect(cloud.get('textarea').element.value).toBe('Nur für Codex')
  await select.setValue('claude-start')
  expect(button.text()).toBe(de.sessionDialogs.cloud.run['claude-start'])
  await button.trigger('click')
  expect(send).toHaveBeenCalledExactlyOnceWith({
    instanceId: 'claude',
    prompt: 'Nur für Claude',
    cloud: { kind: 'claude-start' }
  })
  wrapper.unmount()
})

it('zeigt den Eingabefehler am betroffenen Feld und entfernt ihn nach der Korrektur', async () => {
  const { wrapper, cloud } = await openCloud()
  const [id, branch] = cloud.findAll('input')
  await id!.setValue('env_4')
  await branch!.setValue('ungültig..branch')
  expect(branch!.attributes('aria-invalid')).toBe('true')
  expect(branch!.attributes('aria-errormessage')).toBe(cloud.get('[role=alert]').attributes('id'))
  expect(cloud.get('[role=alert]').text()).toBe(de.sessionDialogs.cloud.invalid.branch)
  await branch!.setValue('main')
  expect(cloud.find('[role=alert]').exists()).toBe(false)
  expect(branch!.attributes('aria-invalid')).toBe('false')
  wrapper.unmount()
})

it.each(['session_abc', 'cse_abc', 'https://claude.ai/code/cse_abc'])(
  'verwendet %s nur zum Verbinden und nie als Auftrag',
  async (url) => {
    const { wrapper, cloud, send, button } = await openCloud()
    await cloud.get('select').setValue('claude-start')
    await cloud.get('textarea').setValue(url)
    expect(button.attributes('disabled')).toBeDefined()
    await cloud.get('select').setValue('claude-attach')
    await cloud.get('input').setValue(url)
    await button.trigger('click')
    expect(send).toHaveBeenCalledExactlyOnceWith({
      instanceId: 'claude',
      prompt: '',
      cloud: { kind: 'claude-attach', url }
    })
    wrapper.unmount()
  }
)

it('meldet den laufenden Terminalstart und verhindert das doppelte Absenden', async () => {
  const { wrapper, cloud, send, button } = await openCloud()
  const response = deferred<{ reason: 'cancelled' }>()
  send.mockReturnValueOnce(response.promise)
  await cloud.get('select').setValue('claude-start')
  await cloud.get('textarea').setValue('Lies')
  await button.trigger('click')
  expect(cloud.get('.loading-notice').text()).toBe(de.sessionDialogs.cloud.pending)
  await button.trigger('click')
  expect(send).toHaveBeenCalledTimes(1)
  response.resolve({ reason: 'cancelled' })
  await flushPromises()
  expect(button.attributes('disabled')).toBeUndefined()
  expect(cloud.find('.loading-notice').exists()).toBe(false)
  wrapper.unmount()
})
