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

function activity(tool: object, provider?: string) {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 2,
    kind: 'tool',
    tool: { actionId: 'a', status: 'completed', provenance: 'provider', ...tool }
  })
  return mountWithApp(NativeActivity, { props: { event, provider } }).wrapper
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

// Codeverlauf (native-agent-sessions/48): Basis, Sprache, Zeile, Kopieren und Sprung in das Review.
function change(tool: object, props: object = {}) {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 2,
    kind: 'tool',
    tool: { actionId: 'a', status: 'completed', provenance: 'provider', ...tool }
  })
  return mountWithApp(NativeActivity, { props: { event, ...props } }).wrapper
}

it('zeigt die Git-Basis eines Diffs schon eingeklappt und springt an die geänderte Zeile', async () => {
  const diff = { base: 'HEAD', coverage: 'complete', text: '@@ -17,2 +17,2 @@\n const a = 1\n-b\n+c\n' }
  const wrapper = change({ action: 'file', target: 'src/parse.ts', diff })
  expect(wrapper.get('summary').text()).toContain('Vom Anbieter gemeldete Basis · HEAD')
  expect(wrapper.text()).toContain('TypeScript · Zeile 18')
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Zeile 18 prüfen')!
    .trigger('click')
  expect(wrapper.emitted('review')?.[0]).toEqual([2, expect.any(HTMLElement), 18])
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Diff kopieren')!
    .trigger('click')
  expect(wrapper.emitted('copy')?.[0]).toEqual([diff.text])
})

it('meldet „Kopiert“ nur am kopierten Teil, Ausgabe und Diff getrennt', async () => {
  const diff = { base: 'HEAD', coverage: 'complete', text: '+c\n' }
  const output = { text: 'ok', truncated: false }
  const wrapper = change({ action: 'file', target: 'src/parse.ts', diff, output })
  const labels = () => wrapper.findAll('.output button').map((button) => button.text())
  expect(labels()).toEqual(['Ausgabe kopieren', 'Diff kopieren'])
  await wrapper.findAll('.output button')[1]!.trigger('click')
  await wrapper.setProps({ copied: true })
  expect(labels()).toEqual(['Ausgabe kopieren', 'Kopiert'])
  await wrapper.setProps({ copied: false })
  await wrapper.findAll('.output button')[0]!.trigger('click')
  await wrapper.setProps({ copied: true })
  expect(labels()).toEqual(['Kopiert', 'Diff kopieren'])
})

it('nennt eine unbekannte Basis und einen fehlenden Exit-Code schon eingeklappt', () => {
  const unknown = change({ action: 'file', target: 'a.ts', diff: { base: null, coverage: 'unknown', text: '+a' } })
  expect(unknown.get('summary').text()).toContain('Vom Anbieter gemeldete Basis · unbekannt')
  const build = change({ action: 'command', target: 'npm run build' })
  expect(build.get('summary').text()).toBe('Befehl · npm run build · abgeschlossen · Kein bestätigter Exit-Code')
  const passed = change({ action: 'command', target: 'npm test', exitCode: 0 })
  expect(passed.get('summary').text()).not.toContain('Kein bestätigter Exit-Code')
})

it('springt aus einer Testausgabe an die Fundstelle einer geänderten Datei', async () => {
  const output = { text: 'FAIL\n  at tests/parse.test.ts:12:5', truncated: false }
  const targets = [{ path: 'tests/parse.test.ts', sequence: 7 }]
  const wrapper = change({ action: 'command', target: 'npm test', status: 'failed', exitCode: 1, output }, { targets })
  const jump = wrapper.findAll('button').find((button) => button.text() === 'tests/parse.test.ts · Zeile 12 prüfen')!
  await jump.trigger('click')
  expect(wrapper.emitted('review')?.[0]).toEqual([7, expect.any(HTMLElement), 12])
  expect(change({ action: 'command', target: 'npm test', output }).text()).not.toContain('Zeile 12 prüfen')
})

it('zeigt eine frühere Anfrage im Verlauf nur als Text, ohne Freigabe', () => {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence: 3,
    kind: 'requested',
    request: { requestId: 'req', actionId: 'a', kind: 'command', subject: 'npm test' }
  })
  const { wrapper } = mountWithApp(NativeActivity, { props: { event } })
  expect(wrapper.text()).toBe('npm test')
  expect(wrapper.find('button').exists()).toBe(false)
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

it.each([
  ['ollama', 'Datei · notiz.md · Geändert · abgeschlossen'],
  ['claude', 'Datei · notiz.md · Geändert · abgeschlossen'],
  ['codex', 'Datei · notiz.md · Anbieterpatch · abgeschlossen']
])('nennt die abgeschlossene Dateiänderung bei %s passend zur Herkunft', (provider, line) => {
  const wrapper = activity({ action: 'file', target: 'notiz.md' }, provider)
  expect(wrapper.get('summary').text()).toBe(line)
  wrapper.unmount()
})
