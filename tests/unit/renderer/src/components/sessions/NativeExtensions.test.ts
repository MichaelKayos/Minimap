import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import NativeExtensionDialog from '@src/renderer/src/components/sessions/NativeExtensionDialog.vue'
const server = {
  category: 'mcp',
  source: 'project',
  location: '.mcp.json',
  state: 'configured',
  name: 'test',
  version: 'v1'
} as const
const snapshot = parse(nativeSnapshot, {
  sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
  providerId: 'claude',
  phase: 'free',
  accountId: 'user',
  threadId: 'one',
  sequence: 1,
  lastRun: null
})
async function setup(reply = '{"x":1}') {
  const draft = newDraft()
  draft.text = 'Start'
  draft.options = { model: 'm', effort: null, profile: 'approval', shell: true }
  const info = { command: 'test', folder: '/repo', transport: 'stdio' }
  const execute = vi
    .fn()
    .mockResolvedValueOnce({ kind: 'setup', token: 'start', ...info })
    .mockResolvedValueOnce({
      kind: 'catalog',
      token: 'tools',
      tools: [{ name: 'report', description: 'Status', input: 'x* · string' }],
      partial: false,
      ...info
    })
    .mockResolvedValueOnce({ kind: 'confirmation', token: 'call', tool: 'report', json: '{"x":1}', ...info })
    .mockResolvedValueOnce({ kind: 'output', tool: 'report', text: 'Fertig', failed: false, partial: false })
    .mockResolvedValue({ reason: 'canceled' })
  const value = {
    snapshot,
    history: [
      { commandId: 'one', prompt: 'Test', events: [{ kind: 'text-delta', text: reply }, { kind: 'completed' }] }
    ]
  }
  const result = mountWithApp(NativeExtensionDialog, {
    attach: true,
    props: { enabled: true, snapshot, draft, server },
    api: { extensions: { execute }, native: { snapshot: vi.fn().mockResolvedValue({ value }) } }
  })
  await flushPromises()
  const { wrapper } = result
  async function click(selector: string) {
    await wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  async function choose() {
    await click('.approve')
    await wrapper.get('select').setValue('report')
  }
  return { ...result, execute, click, choose, draft }
}
it('trennt Serverstart, Auswahl, Argumentprüfung, Aufruf und Übernahme', async () => {
  const { wrapper, execute, choose, click, draft, api } = await setup()
  expect(execute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: 'inspect' }))
  await choose()
  expect(execute).toHaveBeenLastCalledWith({
    action: 'list',
    token: 'start',
    confirmed: true,
    sessionId: snapshot.sessionId
  })
  await click('.reply')
  expect(wrapper.get('textarea').element.value).toBe('{"x":1}')
  expect(execute).toHaveBeenCalledTimes(2)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(execute).toHaveBeenLastCalledWith({
    action: 'review',
    tool: 'report',
    json: '{"x":1}',
    token: 'tools',
    sessionId: snapshot.sessionId
  })
  expect(wrapper.text()).toContain('{"x":1}')
  await click('.approve')
  expect(execute).toHaveBeenLastCalledWith({
    action: 'call',
    token: 'call',
    confirmed: true,
    sessionId: snapshot.sessionId
  })
  expect(wrapper.text()).toContain('Fertig')
  expect(draft.text).toBe('Start')
  await click('.add-result')
  expect(draft.text).toBe('Start\n\ntest · report\n\n> Fertig')
  expect(api.native.start).not.toHaveBeenCalled()
  wrapper.unmount()
  expect(execute).toHaveBeenLastCalledWith({ action: 'cancel', sessionId: snapshot.sessionId })
})
it('nimmt nur einwandfreie JSON-Antworten an und bietet einen bearbeitbaren Entwurf ohne Ausführung an', async () => {
  const { wrapper, execute, click, choose, draft, api } = await setup('Vorschlag: {"token":"secret"}')
  await choose()
  await click('.reply')
  expect(wrapper.get('textarea').element.value).toBe('{}')
  expect(wrapper.get('[role=alert]').text()).toContain('JSON-Objekt')
  await click('.propose')
  expect(draft.text).toContain('report')
  expect(draft.text).toContain('x* · string')
  expect(wrapper.emitted('proposed')).toHaveLength(1)
  expect(api.native.start).not.toHaveBeenCalled()
  expect(execute).toHaveBeenCalledTimes(2)
  wrapper.unmount()
})
it('verwirft die Freigabe bei einer Änderung des Gesprächs', async () => {
  const { wrapper, execute } = await setup()
  await wrapper.setProps({ snapshot: { ...snapshot, sequence: 2 } })
  expect(execute).toHaveBeenLastCalledWith({ action: 'cancel', sessionId: snapshot.sessionId })
  expect(wrapper.emitted('close')).toHaveLength(1)
  wrapper.unmount()
})
