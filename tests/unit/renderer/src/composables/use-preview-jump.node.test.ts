import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, shallowRef } from 'vue'
import { usePreviewJump, type JumpServices } from '@src/renderer/src/composables/use-preview-jump'
import type { LineTarget } from '@src/renderer/src/preview/line-target'

type Jump = LineTarget & { path: string }

function setup(options: { markdown?: boolean; html?: boolean; paged?: string } = {}) {
  const mode = ref<'read' | 'split' | 'source'>('read')
  const showSource = ref(false)
  const jump = shallowRef<Jump>()
  const preview = shallowRef<unknown>({ kind: 'text' })
  const pending = ref(false)
  const content = { jumpPage: vi.fn(), place: vi.fn(() => undefined), area: null }
  const views = {
    isMarkdown: options.markdown ?? true,
    isHtml: options.html ?? false,
    asMarkdown: computed(() => (options.markdown ?? true) && mode.value !== 'source'),
    markdownSource: computed(() => (options.markdown ?? true) && mode.value !== 'read'),
    paged: computed(() => options.paged),
    mode,
    showSource
  }
  const services = { take: vi.fn(), remember: vi.fn(), missingHeading: vi.fn() }
  usePreviewJump(
    views,
    {
      path: 'Plan.md',
      jump: () => jump.value,
      preview: () => preview.value,
      pending: () => pending.value,
      content: () => content,
      body: () => undefined,
      reveal: vi.fn()
    },
    services as JumpServices
  )
  const go = async (target: Jump) => {
    jump.value = target
    await nextTick()
    await nextTick()
  }
  return { go, mode, showSource, services, content, jump, preview }
}

describe('usePreviewJump (Sprung zur Zeile, terminal/60)', () => {
  it('eine Zeile in gelesenem Markdown zeigt den Quelltext und springt einmal', async () => {
    const { go, mode, services, content } = setup()
    const target = { path: 'Plan.md', line: 3, endLine: 3, withinDocument: true }
    await go(target)
    expect(mode.value).toBe('source')
    expect(services.remember).toHaveBeenCalled()
    expect(services.take).toHaveBeenCalledWith(target)
    expect(content.place).toHaveBeenCalledWith(target)
  })

  it('ein Sprung zu einer anderen Datei oder ohne Vorschau wartet', async () => {
    const { go, services, preview } = setup()
    await go({ path: 'Anders.md', line: 1 })
    preview.value = undefined
    await go({ path: 'Plan.md', line: 1 })
    expect(services.take).not.toHaveBeenCalled()
  })

  it('HTML zeigt für eine Zeile den Quelltext; große Dokumente springen in ihre Abschnitte', async () => {
    const html = setup({ markdown: false, html: true })
    await html.go({ path: 'Plan.md', line: 2, endLine: 2 })
    expect(html.showSource.value).toBe(true)
    const paged = setup({ paged: 'large' })
    const target = { path: 'Plan.md', line: 9, endLine: 9 }
    await paged.go(target)
    expect(paged.mode.value).toBe('read')
    expect(paged.content.jumpPage).toHaveBeenCalledWith(target)
  })

  it('eine Überschrift zeigt Markdown gelesen', async () => {
    const { go, mode } = setup()
    mode.value = 'source'
    await go({ path: 'Plan.md', line: 1, heading: 'Ziele' })
    expect(mode.value).toBe('read')
  })
})
