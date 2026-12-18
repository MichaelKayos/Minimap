import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { useMainArea } from '@src/renderer/src/composables/use-main-area'

function setup(page?: string) {
  const view = reactive({
    layout: undefined as unknown,
    newSessionShown: false,
    page,
    arrangement: undefined as unknown,
    detail: undefined as unknown,
    activeTerminal: undefined as string | undefined,
    activeReading: 'lesen' as string | undefined,
    navigate: vi.fn(async () => undefined)
  })
  const dialogs = reactive({ open: undefined as { kind: string } | undefined })
  const area = useMainArea(view as never, dialogs as never)
  return { area, view, dialogs }
}

describe('useMainArea: was den Hauptbereich füllt (infrastructure/27)', () => {
  it('folgt den Stores', () => {
    const { area, view } = setup()
    expect(area.fullscreen.value).toBe(false)
    view.newSessionShown = true
    expect(area.fullscreen.value).toBe(true)
    view.activeTerminal = 'terminal'
    expect(area.activeContextSessionId.value).toBe('terminal')
  })

  it('der Dialog „Neue Session“ holt aus einer Liste zurück ins Raster', async () => {
    const { area, view, dialogs } = setup('archive')
    dialogs.open = { kind: 'new-session' }
    expect(area.newSessionOpen.value).toBe(true)
    await nextTick()
    expect(view.navigate).toHaveBeenCalledWith({ type: 'grid' })
  })
})
