import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeReview } from '@src/shared/sessions/native-review'
import { nativeSessionId as sessionId } from '@src/shared/sessions/native-values'
import NativeReview from '@src/renderer/src/components/sessions/NativeReview.vue'
import { lineTop } from '@src/renderer/src/preview/line-target'
const id = parse(sessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
function setup(line?: number) {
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
  const mounted = mountWithApp(NativeReview, {
    props: { sessionId: id, sequence: 4, line },
    api: { native: { review } }
  })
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

it('markiert die angeklickte Zeile und lässt keine unsichtbare Zeile nach dem letzten Umbruch zu', async () => {
  const { wrapper, review, value } = setup()
  await flushPromises()
  review.mockResolvedValue({ value: { ...value, source: value.source + '\n' } })
  await wrapper.get('button.refresh').trigger('click')
  await flushPromises()
  await wrapper.get('pre.code').trigger('click', { clientY: lineTop(2) + 1 })
  expect(wrapper.get('input').element.value).toBe('2')
  expect(wrapper.get('.highlighted').attributes('style')).toContain('--selected-top: ' + lineTop(2) + 'px')
  await wrapper.get('input').setValue('3')
  expect(wrapper.get('input').attributes('max')).toBe('2')
  expect(wrapper.find('.highlighted').exists()).toBe(false)
  expect(wrapper.get('button.reference').attributes()).toHaveProperty('disabled')
})

it('erklärt den leeren Vergleich und erlaubt das Zurücknehmen der Prüfung', async () => {
  const { wrapper, review, value } = setup()
  await flushPromises()
  review.mockResolvedValue({ value: { ...value, diff: '' } })
  await wrapper.get('button.refresh').trigger('click')
  await flushPromises()
  await wrapper.get('button.diff').trigger('click')
  expect(wrapper.get('[role=status]').text()).toContain('Keine Änderungen')
  expect(wrapper.find('button.reference').exists()).toBe(false)
  const mark = wrapper.get('button.mark')
  await mark.trigger('click')
  expect(mark.attributes('aria-pressed')).toBe('true')
  await mark.trigger('click')
  expect(mark.attributes('aria-pressed')).toBe('false')
})

it('öffnet einen Belegsprung an seiner Zeile; der Zeilenbezug nimmt sie in den Composer', async () => {
  const { wrapper } = setup(2)
  await flushPromises()
  expect((wrapper.get('input').element as HTMLInputElement).value).toBe('2')
  await wrapper.get('button.reference').trigger('click')
  expect(wrapper.emitted('reference')?.[0]?.[0]).toMatchObject({ kind: 'review-line', line: 2, text: '  second' })
})
