import { it, expect, vi } from 'vitest'
import { createDraftRenderer } from '@src/renderer/src/preview/render-draft'
import { runJob } from '@src/renderer/src/preview/run-job'

it('liefert Text sofort und startet nur das jüngste Diagramm nach der Schreibpause', () => {
  vi.useFakeTimers()
  try {
    const render = vi.fn()
    const drafts = createDraftRenderer(render)
    const file = (text: string) => ({ kind: 'markdown', profile: 'file', text, uiLanguage: 'de' }) as const
    drafts.submit(file('Start'))
    const first = file('~~~mermaid\nflowchart LR\n~~~')
    drafts.submit(first)
    vi.advanceTimersByTime(200)
    const last = file(first.text + '\nNeu')
    drafts.submit(last)
    expect(render).toHaveBeenLastCalledWith({ ...last, deferDiagrams: true })
    vi.advanceTimersByTime(200)
    expect(render).toHaveBeenCalledTimes(3)
    vi.advanceTimersByTime(80)
    expect(render).toHaveBeenLastCalledWith(last)
    drafts.submit(first)
    drafts.dispose()
    vi.runAllTimers()
    expect(render).toHaveBeenCalledTimes(5)
  } finally {
    vi.useRealTimers()
  }
})

it('zeigt vor der Diagrammberechnung den Code und den folgenden Absatz', async () => {
  const result = await runJob({
    kind: 'markdown',
    profile: 'file',
    text: '~~~mermaid\nflowchart LR\nA-->B\n~~~\n\nNeu',
    uiLanguage: 'de',
    deferDiagrams: true
  })
  expect(result.html).not.toContain('<svg')
  expect(result.html).toContain('Neu')
  expect(result.blocks?.map((block) => block.kind)).toEqual(['code', 'paragraph'])
})
