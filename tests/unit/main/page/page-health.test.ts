import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { watchPageHealth } from '../../../../src/main/page/page-health'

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
    watchPageHealth(contents, vi.fn(), vi.fn(), log)
    contents.emit('unresponsive')
    contents.emit('responsive')
    expect(log.error).toHaveBeenCalledWith('Oberfläche reagiert nicht', expect.any(Error))
    expect(log.info).toHaveBeenCalledWith('Oberfläche reagiert wieder', {})
  })
})
