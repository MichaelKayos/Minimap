import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { previewState } from '@src/shared/sessions/native-preview'
import NativePreviewControl from '@src/renderer/src/components/sessions/NativePreviewControl.vue'
const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'codex',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const base = { scripts: [], cwd: '/repo', server: 'stopped', output: '', console: '' }
const active = parse(previewState, {
  ...base,
  agent: {
    tabId: 't1',
    grantId: 'grant',
    scope: 'observe',
    expiresAt: Date.now() + 10000,
    tools: [],
    running: 'check_capture',
    history: [{ name: 'check_expect', at: 10, route: '/login', detail: 'button', state: 'passed' }]
  }
})
function setup() {
  const preview = vi.fn().mockResolvedValue({ value: active })
  const { wrapper } = mountWithApp(NativePreviewControl, {
    props: { snapshot, tabId: 't1', epoch: 7, state: parse(previewState, base), disabled: false },
    api: { native: { preview } }
  })
  return { wrapper, preview }
}
it('erteilt nur nach Auswahl der Stufe Zugriff auf den aktuellen Tab und widerruft auch während der Prüfung', async () => {
  const { wrapper, preview } = setup()
  await wrapper.get('button').trigger('click')
  expect(wrapper.get('select').element.value).toBe('observe')
  await wrapper.get('select').setValue('test')
  expect(wrapper.get('.caution').text()).toContain('klicken')
  expect(preview).not.toHaveBeenCalled()
  await wrapper.get('.grant').trigger('click')
  await flushPromises()
  expect(preview).toHaveBeenCalledWith({
    sessionId: snapshot.sessionId,
    action: { kind: 'grant', confirmed: true, scope: 'test', epoch: 7, tabId: 't1' }
  })
  expect(wrapper.emitted('refresh')).toHaveLength(1)
  await wrapper.setProps({ state: active, disabled: true })
  expect(wrapper.text()).toContain('Läuft')
  expect(wrapper.text()).toContain('Bestanden')
  expect(wrapper.get('.revoke').attributes('disabled')).toBeUndefined()
  await wrapper.get('.revoke').trigger('click')
  expect(preview).toHaveBeenLastCalledWith({ sessionId: snapshot.sessionId, action: { kind: 'revoke' } })
  await wrapper.setProps({ state: parse(previewState, base) })
  expect(wrapper.text()).toContain('Zugriff beendet')
  wrapper.unmount()
})
it('übernimmt keine Freigabe von einem anderen Tab und zeigt verweigerte Zugriffe', async () => {
  const { wrapper, preview } = setup()
  await wrapper.setProps({ state: active, tabId: 'other' })
  expect(wrapper.find('.revoke').exists()).toBe(false)
  await wrapper.get('button').trigger('click')
  preview.mockResolvedValueOnce({ reason: 'busy' })
  await wrapper.get('.grant').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Projektrechte')
  wrapper.unmount()
})
