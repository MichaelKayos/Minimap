/** Das Tippen eines Auftrags bei einem Anbieter, den nur Daten beschreiben (sessions/94). */
import { describe, expect, it, vi } from 'vitest'
import { deliverPrompt } from '@src/main/terminal'
import { promptReaderOf } from '@src/shared/rename/prompt-screen'
import type { SessionLocation } from '@src/shared/session'
import { patterns, screenWith } from '@tests/unit/shared/rename/invented-prompt.testutil'

describe('Ein Anbieter nur aus Daten', () => {
  const reader = promptReaderOf('eigen', patterns)!

  function terminal(location: SessionLocation) {
    let value = ''
    const write = vi.fn((data: string) => {
      value = data === '\r' ? '' : data.slice(6, -6)
      return true
    })
    const access = {
      current: () => true,
      stillAllowed: async () => true,
      connection: () => ({ screen: async () => screenWith(value), write }),
      listed: async () => ({ location, status: 'free' as const }),
      pause: async () => {}
    }
    return { access, write }
  }

  it('bekommt seinen Auftrag getippt', async () => {
    const { access, write } = terminal('terminal')
    expect(await deliverPrompt({ ...access, input: reader }, 'Prüfen')).toBe(true)
    expect(write.mock.calls).toEqual([['\x1b[200~Prüfen\x1b[201~'], ['\r']])
  })

  it('bekommt nichts getippt nach dem Muster eines anderen Anbieters oder an einem anderen Ort', async () => {
    const wrongPattern = terminal('background')
    expect(await deliverPrompt({ ...wrongPattern.access, input: promptReaderOf('claude')! }, 'Prüfen')).toBe(false)
    const wrongPlace = terminal('background')
    expect(await deliverPrompt({ ...wrongPlace.access, input: reader }, 'Prüfen')).toBe(false)
    expect(wrongPattern.write).not.toHaveBeenCalled()
    expect(wrongPlace.write).not.toHaveBeenCalled()
  })
})
