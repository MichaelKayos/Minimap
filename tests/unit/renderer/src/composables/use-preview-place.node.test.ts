import { describe, expect, it, vi } from 'vitest'
import { ref, shallowRef } from 'vue'
import { usePreviewPlace } from '@src/renderer/src/composables/use-preview-place'

const mode = vi.hoisted(() => ({ options: {} as Record<string, unknown> }))
vi.mock('@src/renderer/src/composables/use-markdown-mode', () => ({
  useMarkdownMode: (options: Record<string, unknown>) => {
    mode.options = options
    return { switchTo: vi.fn(), fromReader: vi.fn(), menu: shallowRef() }
  }
}))

function setup(options: { split?: HTMLElement | null; paged?: unknown } = {}) {
  const body = shallowRef({ id: 'body' } as unknown as HTMLElement)
  const content = {
    splitReader: options.split ?? null,
    area: null,
    jumpPage: vi.fn(),
    place: vi.fn(),
    cursor: vi.fn(() => ({ anchor: 1, head: 2, line: 3 }))
  }
  const views = {
    isMarkdown: true,
    isHtml: false,
    asMarkdown: ref(true),
    markdownSource: ref(false),
    paged: ref(options.paged),
    mode: ref<'read' | 'source' | 'split'>('read'),
    showSource: ref(false),
    blocks: ref(undefined),
    modeSwitch: ref(true),
    pending: ref(false)
  }
  const place = usePreviewPlace(
    views,
    {
      path: 'Plan.md',
      active: () => true,
      jump: () => undefined,
      preview: () => undefined,
      content: () => content,
      body,
      reveal: vi.fn()
    },
    { take: vi.fn(), remember: vi.fn(), missingHeading: vi.fn() }
  )
  return { place, content, body, views }
}

describe('usePreviewPlace: Stelle im Dokument der Vorschau (infrastructure/27)', () => {
  it('liest in der geteilten Ansicht die rechte Hälfte, sonst den Körper', () => {
    const split = { id: 'split' } as unknown as HTMLElement
    expect(setup({ split }).place.readerBody.value).toBe(split)
    const { place, body } = setup()
    expect(place.readerBody.value).toBe(body.value)
  })

  it('der Moduswechsel gilt nur mit Umschalter und nicht abschnittsweise', () => {
    const { views } = setup()
    const enabled = mode.options['enabled'] as () => boolean
    expect(enabled()).toBe(true)
    views.paged.value = 'deferred'
    expect(enabled()).toBe(false)
  })

  it('Stelle und Schreibmarke fragt der Moduswechsel beim Inhalt', () => {
    const { content } = setup()
    const target = { line: 4 }
    ;(mode.options['place'] as (target: unknown) => void)(target)
    expect(content.place).toHaveBeenCalledWith(target)
    expect((mode.options['cursor'] as () => unknown)()).toEqual({ anchor: 1, head: 2, line: 3 })
  })
})
