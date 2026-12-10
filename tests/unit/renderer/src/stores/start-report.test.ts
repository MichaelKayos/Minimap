import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useStartReportStore } from '../../../../../src/renderer/src/stores/start-report'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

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
