import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeActivity from '@src/renderer/src/components/sessions/NativeActivity.vue'

// Welcher Rat zu welchem Anbieter gehört: native-activity.node.test.ts.
it('zeigt bei abgelaufener Anmeldung den Rat zum Anbieter', () => {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 2,
    kind: 'failed',
    reason: 'expired',
    reusable: true
  })
  const { wrapper } = mountWithApp(NativeActivity, { props: { event, provider: 'claude' } })
  expect(wrapper.text()).toContain('claude auth login --claudeai')
  wrapper.unmount()
})

function activity(tool: object) {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 2,
    kind: 'tool',
    tool: { actionId: 'a', status: 'completed', provenance: 'provider', ...tool }
  })
  return mountWithApp(NativeActivity, { props: { event } }).wrapper
}

it.each([0, 1])('zeigt den bestätigten Exit-Code %i auch bei eingeklapptem Befehl', (exitCode) => {
  const wrapper = activity({ action: 'command', target: 'npm test', exitCode })
  expect(wrapper.get('summary').text()).toContain('Exit-Code ' + exitCode)
})

it('nennt die vom Anbieter gemeldete Basis und kennzeichnet unvollständige Patches', () => {
  const wrapper = activity({
    action: 'file',
    target: 'app.ts',
    diff: { base: 'v1', coverage: 'partial', text: '+a' }
  })
  expect(wrapper.text()).toContain('Vom Anbieter gemeldete Basis · v1')
  expect(wrapper.text()).toContain('Anbieterpatch gekürzt')
})

it('klappt die Denkschritte eines Modells ein, unter dem Wort „Denken“ (ollama-integration/08, G20)', () => {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 2,
    kind: 'thinking-delta',
    text: 'Erst die Datei lesen.'
  })
  const { wrapper } = mountWithApp(NativeActivity, { props: { event } })
  const details = wrapper.get<HTMLDetailsElement>('details.thinking')
  expect(details.element.open).toBe(false)
  expect(wrapper.get('summary').text()).toBe('Denken')
  expect(details.get('p').text()).toBe('Erst die Datei lesen.')
  wrapper.unmount()
})

it('bietet nach „Kontext voll“ eine neue Session an (ollama-integration/08, G7)', () => {
  const failed = (reason: string) =>
    parse(nativeEvent, {
      sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
      runId: 'run',
      sequence: 2,
      kind: 'failed',
      reason,
      reusable: true
    })
  const full = mountWithApp(NativeActivity, { props: { event: failed('context-full'), provider: 'ollama' } }).wrapper
  expect(full.text()).toContain('Kontext voll')
  expect(full.get('.new-session').text()).toBe('Neue Session')
  const limit = mountWithApp(NativeActivity, { props: { event: failed('step-limit'), provider: 'ollama' } }).wrapper
  expect(limit.find('.new-session').exists()).toBe(false)
})
