import { describe, expect, it, vi } from 'vitest'
import { split, single } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { open, text } from './file-preview.testutil'

// Der Arbeits-Thread färbt nur ein; ohne ihn zeigt der Editor den Text ungefärbt (`file-preview-worker.testutil.ts`).
vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

// Vorher E2E in 14e-felder-per-tastatur und 14b-felder-teilen-und-vergroessern (testing/37).
describe('FilePreview: Esc in einem vergrößerten Feld (app-rahmen/42)', () => {
  it('stellt nur die Anordnung wieder her, ohne ein Feld zu schließen; das nächste Esc führt zurück', async () => {
    const { wrapper } = await open(text('x'), { path: 'zwei.md', props: { pane: 'p8', split: true } })
    const mainView = useViewStore()
    const mainViewPanes = useViewPanesStore()
    const layout = split(single('p7', { kind: 'file', path: 'eins.md' }), 'p7', 'right', 'p8', {
      kind: 'file',
      path: 'zwei.md'
    })
    await mainView.navigate({ type: 'arrange', layout })
    mainViewPanes.toggleMaximized()
    expect(mainViewPanes.maximized).toBe('p8')

    press('Escape')
    expect(mainViewPanes.maximized).toBeUndefined()
    expect(mainView.panes).toHaveLength(2)
    expect(wrapper.emitted('back')).toBeUndefined()
    expect(wrapper.emitted('close')).toBeUndefined()

    press('Escape')
    expect(wrapper.emitted('back')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})
