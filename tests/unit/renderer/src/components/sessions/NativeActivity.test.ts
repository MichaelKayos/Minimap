import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeActivity from '@src/renderer/src/components/sessions/NativeActivity.vue'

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
