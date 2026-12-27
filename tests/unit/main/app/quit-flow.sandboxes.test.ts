import { describe, expect, it, vi } from 'vitest'
import { pending, setup } from './quit-flow.testutil'

describe('Der Ablauf beim Beenden nach der Antwort (sandbox-projekt/09)', () => {
  it('ein weiteres Beenden während des Verschiebens unterbricht nichts und fragt nach einem Abbruch nicht noch einmal', async () => {
    const answer = pending<boolean>()
    let decided = () => {}
    const { requestQuit, flow, options, log } = setup(() => [])
    options.ask.mockImplementation((done?: () => void) => {
      decided = done!
      return answer.promise
    })
    requestQuit()
    decided()
    const cancelled = vi.fn()
    requestQuit()
    flow.request(cancelled)
    answer.resolve(false)
    await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce())
    expect(options.ask).toHaveBeenCalledOnce()
    expect(log).not.toContain('beendet')
  })

  it('sagt beim Ende der Sitzung Bescheid, bevor die Schritte laufen, und bei jedem Abbruch', async () => {
    const { requestQuit, passes, options, log } = setup(
      (log) => [{ name: 'eins', run: () => void log.push('eins') }],
      async () => false
    )
    options.cancelled.mockImplementation(() => log.push('abgebrochen'))
    options.sessionEnds.mockImplementation(() => log.push('Sitzung endet'))
    requestQuit()
    await vi.waitFor(() => expect(log).toContain('abgebrochen'))
    passes('session-end')
    expect(log.slice(-4)).toEqual(['Sitzung endet', 'eins', 'app.quit', 'beendet'])
  })
})
