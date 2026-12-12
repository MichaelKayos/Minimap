import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeReview } from '@src/shared/sessions/native-review'
import { nativeSessionId as sessionId } from '@src/shared/sessions/native-values'
import NativeReview from '@src/renderer/src/components/sessions/NativeReview.vue'
const id = parse(sessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
function setup() {
  const value = parse(nativeReview, {
    entry: 'app.ts',
    cwd: '/repo',
    source: '  first\n  second',
    state: 'text',
    version: 'two',
    base: 'one',
    diff: '-original\n+  first\n+  second',
    partial: false,
    patch: '+  first'
  })
  const review = vi.fn().mockResolvedValue({ value })
  const mounted = mountWithApp(NativeReview, { props: { sessionId: id, sequence: 4 }, api: { native: { review } } })
  return { ...mounted, review, value }
}
it('bindet Prüfung und Zeilenbezug an Datei, Seite und Fassung', async () => {
  const { wrapper, review, value } = setup()
  await flushPromises()
  expect(wrapper.text()).toContain('app.ts')
  expect(wrapper.get('pre.code').element.textContent).toBe(value.source)
  await wrapper.get('button.mark').trigger('click')
  expect(wrapper.text()).toContain('Geprüft')
  await wrapper.get('input').setValue('2')
  await wrapper.get('button.reference').trigger('click')
  expect(wrapper.emitted('reference')?.[0]?.[0]).toMatchObject({
    kind: 'review-line',
    entry: 'app.ts',
    line: 2,
    side: 'source',
    text: '  second',
    version: 'two',
    sequence: 4
  })
  await wrapper.get('button.diff').trigger('click')
  expect(wrapper.get('pre.code').element.textContent).toBe(value.diff)
  await wrapper.get('button.source').trigger('click')
  review.mockResolvedValue({ value: { ...value, version: 'three' } })
  await wrapper.get('button.refresh').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('veraltet')
})
it('lässt einen Anbieterpatch nicht als lokalen Stand markieren', async () => {
  const { wrapper } = setup()
  await flushPromises()
  await wrapper.get('button.patch').trigger('click')
  expect(wrapper.find('button.reference').exists()).toBe(false)
  expect(wrapper.find('button.mark').exists()).toBe(false)
})
