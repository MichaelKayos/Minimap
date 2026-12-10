import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { watchPageHealth } from '@src/main/page/page-health'

function page() {
  return Object.assign(new EventEmitter(), { reload: vi.fn(), isDestroyed: () => false })
}

describe('Absturz der Oberfläche (A15)', () => {
  it('protokolliert den Absturz und lädt nach „Neu laden“ neu', async () => {
    const contents = page()
    const ask = vi.fn(async () => 'reload' as const)
    const log = { error: vi.fn(), info: vi.fn() }
    watchPageHealth(contents, ask, vi.fn(), log)

    contents.emit('render-process-gone', {}, { reason: 'crashed', exitCode: -1073741819 })
    await vi.waitFor(() => expect(contents.reload).toHaveBeenCalledOnce())
    expect(ask).toHaveBeenCalledOnce()
    expect(log.error).toHaveBeenCalledWith('Oberfläche abgestürzt', expect.any(Error))
    expect(String(log.error.mock.calls[0]![1])).toContain('crashed')
  })

  it('schließt das Fenster, wenn der Nutzer nicht neu laden will', async () => {
    const contents = page()
    const close = vi.fn()
    watchPageHealth(contents, async () => 'close', close, { error: vi.fn(), info: vi.fn() })
    contents.emit('render-process-gone', {}, { reason: 'oom', exitCode: 1 })
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(contents.reload).not.toHaveBeenCalled()
  })

  it('fragt nicht nach einem gewollten Ende', () => {
    const contents = page()
    const ask = vi.fn()
    watchPageHealth(contents, ask, vi.fn(), { error: vi.fn(), info: vi.fn() })
    contents.emit('render-process-gone', {}, { reason: 'clean-exit', exitCode: 0 })
    expect(ask).not.toHaveBeenCalled()
  })

  it('protokolliert eine hängende Oberfläche und ihr Erholen', () => {
    const contents = page()
    const log = { error: vi.fn(), info: vi.fn() }
    watchPageHealth(
      contents,
      vi.fn(async () => 'wait' as const),
      vi.fn(),
      log
    )
    contents.emit('unresponsive')
    contents.emit('responsive')
    expect(log.error).toHaveBeenCalledWith('Oberfläche reagiert nicht', expect.any(Error))
    expect(log.info).toHaveBeenCalledWith('Oberfläche reagiert wieder', {})
  })
})

describe('Hängende Oberfläche (technik/182)', () => {
  it('bietet Neuladen an und lädt nach „Neu laden“ neu', async () => {
    const contents = page()
    const ask = vi.fn(async () => 'reload' as const)
    watchPageHealth(contents, ask, vi.fn(), { error: vi.fn(), info: vi.fn() })
    contents.emit('unresponsive')
    await vi.waitFor(() => expect(contents.reload).toHaveBeenCalledOnce())
    expect(ask).toHaveBeenCalledWith('unresponsive')
  })

  it('lässt die Seite nach „Warten“, wie sie ist', async () => {
    const contents = page()
    const close = vi.fn()
    const ask = vi.fn(async () => 'wait' as const)
    watchPageHealth(contents, ask, close, { error: vi.fn(), info: vi.fn() })
    contents.emit('unresponsive')
    await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce())
    await Promise.resolve()
    expect(contents.reload).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('fragt nur einmal, solange die Frage offen ist, danach wieder', async () => {
    const contents = page()
    let answer: (value: 'wait') => void = () => {}
    const ask = vi.fn(() => new Promise<'wait'>((resolve) => (answer = resolve)))
    watchPageHealth(contents, ask, vi.fn(), { error: vi.fn(), info: vi.fn() })
    contents.emit('unresponsive')
    contents.emit('render-process-gone', {}, { reason: 'crashed', exitCode: 1 })
    expect(ask).toHaveBeenCalledOnce()
    answer('wait')
    await vi.waitFor(() => {
      contents.emit('unresponsive')
      expect(ask).toHaveBeenCalledTimes(2)
    })
  })

  it('protokolliert, wenn die Rückfrage scheitert', async () => {
    const contents = page()
    const log = { error: vi.fn(), info: vi.fn() }
    watchPageHealth(contents, () => Promise.reject(new Error('kein Dialog')), vi.fn(), log)
    contents.emit('unresponsive')
    await vi.waitFor(() =>
      expect(log.error).toHaveBeenCalledWith('Nach dem Zustand der Oberfläche fragen', expect.any(Error))
    )
  })

  it('tut nichts mehr, wenn die Seite inzwischen weg ist', async () => {
    const contents = Object.assign(page(), { isDestroyed: () => true })
    const close = vi.fn()
    const ask = vi.fn(async () => 'close' as const)
    watchPageHealth(contents, ask, close, { error: vi.fn(), info: vi.fn() })
    contents.emit('unresponsive')
    await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce())
    await Promise.resolve()
    expect(close).not.toHaveBeenCalled()
  })
})

describe('Gescheitertes Laden (technik/182)', () => {
  it('protokolliert den Fehler und fragt statt eines leeren Fensters', async () => {
    const contents = page()
    const ask = vi.fn(async () => 'reload' as const)
    const log = { error: vi.fn(), info: vi.fn() }
    watchPageHealth(contents, ask, vi.fn(), log)
    contents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'app://minimap/index.html', true)
    await vi.waitFor(() => expect(contents.reload).toHaveBeenCalledOnce())
    expect(ask).toHaveBeenCalledWith('load-failed')
    expect(log.error).toHaveBeenCalledWith('Oberfläche laden', expect.any(Error))
    expect(String(log.error.mock.calls[0]![1])).toContain('ERR_FILE_NOT_FOUND (-6) app://minimap/index.html')
  })

  it('übergeht abgebrochenes Laden und Rahmen in der Seite', () => {
    const contents = page()
    const ask = vi.fn()
    watchPageHealth(contents, ask, vi.fn(), { error: vi.fn(), info: vi.fn() })
    contents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'app://minimap/index.html', true)
    contents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'app://minimap/rahmen.html', false)
    expect(ask).not.toHaveBeenCalled()
  })
})
