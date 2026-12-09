import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStartReportStore } from '../../../../../src/renderer/src/stores/start-report'

const api = vi.hoisted(() => ({ app: { reportStart: vi.fn() } }))
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

describe('Startzeiten dieses Fensters (technik/151)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    api.app.reportStart.mockReset()
  })

  it('meldet erst, wenn das erste Bild und „bedienbar“ da sind, und nur einmal', () => {
    const store = useStartReportStore()

    store.markFirstPaint(1_400)
    expect(api.app.reportStart).not.toHaveBeenCalled()
    store.markUsable(1_650)
    store.markUsable(1_900)
    store.markFirstPaint(2_000)

    expect(api.app.reportStart).toHaveBeenCalledOnce()
    expect(api.app.reportStart).toHaveBeenCalledWith({ firstPaint: 1_400, usable: 1_650 })
  })

  it('meldet auch, wenn „bedienbar“ vor dem ersten Bild kommt', () => {
    const store = useStartReportStore()

    store.markUsable(1_500)
    store.markFirstPaint(1_600)

    expect(api.app.reportStart).toHaveBeenCalledWith({ firstPaint: 1_600, usable: 1_500 })
  })
})
