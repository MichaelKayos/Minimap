import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import DocumentFind from '@src/renderer/src/components/preview/DocumentFind.vue'
import { useManualStore } from '@src/renderer/src/stores/manual'
import { highlightMatches } from '@src/renderer/src/preview/search-highlights'

function search(target: HTMLElement) {
  const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true, bubbles: true })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

it('übernimmt Strg+F nur in der aktiven Leseansicht und gibt bei Escape Fokus und Position zurück', async () => {
  const body = document.createElement('div')
  body.tabIndex = 0
  body.className = 'file-preview'
  body.innerHTML =
    '<article data-profile="file"><p>Plan</p></article><div class="cm-editor"><textarea></textarea></div><dialog><input></dialog>'
  const outside = document.createElement('input')
  document.body.append(body, outside)
  const { wrapper } = mountWithApp(DocumentFind, {
    props: { active: false, body, html: body.innerHTML, entries: [] },
    attach: true,
    api: { host: { id: 'linux' } }
  })
  try {
    const paragraph = body.querySelector('p')!
    expect(search(paragraph)).toBe(false)
    await wrapper.setProps({ active: true, body: null })
    expect(search(document.body)).toBe(false)
    await wrapper.setProps({ body })
    expect(search(outside)).toBe(false)
    expect(search(body.querySelector('textarea')!)).toBe(false)
    expect(search(body.querySelector('input')!)).toBe(false)
    expect(wrapper.find('[role=search]').exists()).toBe(false)
    body.scrollTop = 53
    expect(search(paragraph)).toBe(true)
    await flushPromises()
    const input = wrapper.get('input')
    expect(document.activeElement).toBe(input.element)
    body.scrollTop = 130
    await input.trigger('keydown', { key: 'Escape' })
    expect(body.scrollTop).toBe(53)
    expect(document.activeElement).toBe(body)
    expect(search(document.body)).toBe(true)
    await flushPromises()
    expect(wrapper.find('[role=search]').exists()).toBe(true)
    const manual = useManualStore()
    manual.open()
    await wrapper.setProps({ active: false })
    expect(search(document.body)).toBe(false)
    expect(wrapper.find('[role=search]').exists()).toBe(true)
    manual.close()
    await wrapper.setProps({ active: true })
    expect(wrapper.find('[role=search]').exists()).toBe(true)
    await wrapper.setProps({ active: false })
    expect(wrapper.find('[role=search]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
    body.remove()
    outside.remove()
  }
})

it('lässt beim Schließen einer alten Suche die Markierungen der neuen Suche bestehen', () => {
  class Mark extends Set<Range> {
    priority = 0
    constructor(...ranges: Range[]) {
      super(ranges)
    }
  }
  const highlights = new Map<string, Mark>()
  vi.stubGlobal('Highlight', Mark)
  vi.stubGlobal('CSS', { highlights })
  try {
    const target = document.createElement('p')
    target.textContent = 'Plan'
    const hit = { range: document.createRange(), target, position: 0 }
    hit.range.selectNodeContents(target)
    const next = { ...hit, range: hit.range.cloneRange(), position: 1 }
    const close = highlightMatches([hit, next], next)
    expect([...highlights.get('document-matches')!]).toEqual([hit.range, next.range])
    expect(highlights.get('document-current')?.has(next.range)).toBe(true)
    expect(highlights.get('document-current')?.priority).toBe(1)
    const latest = highlightMatches([hit], undefined)
    close()
    expect(highlights.get('document-matches')?.size).toBe(1)
    expect(highlights.get('document-current')?.size).toBe(0)
    latest()
    expect(highlights.size).toBe(0)
  } finally {
    vi.unstubAllGlobals()
  }
})
