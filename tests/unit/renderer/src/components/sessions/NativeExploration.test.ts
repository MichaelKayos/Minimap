import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeExploration from '@src/renderer/src/components/sessions/NativeExploration.vue'

function row(sequence: number, tool: object) {
  const event = parse(nativeEvent, {
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    runId: 'run',
    sequence,
    kind: 'tool',
    tool: { actionId: 'a' + sequence, action: 'file', status: 'completed', provenance: 'provider', ...tool }
  })
  return { id: 'e' + sequence, kind: 'event' as const, event, hadFailure: false }
}

it('fasst Dateiänderungen zusammen, nennt Fehler und Datei eingeklappt und behält den Sprung ins Review', async () => {
  const diff = { base: 'HEAD', coverage: 'complete', text: '@@ -1 +1 @@\n-a\n+b' }
  const items = [row(2, { target: 'src/a.ts', diff }), row(3, { target: 'src/b.ts', status: 'failed' })]
  const { wrapper } = mountWithApp(NativeExploration, { props: { items, kind: 'changes', copied: undefined } })
  const summary = wrapper.get('summary.failed')
  expect(summary.text()).toBe('2 Dateien geändert · fehlgeschlagen · src/b.ts')
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Zeile 1 prüfen')!
    .trigger('click')
  expect(wrapper.emitted('review')?.[0]).toEqual([2, expect.any(HTMLElement), 1])
})
