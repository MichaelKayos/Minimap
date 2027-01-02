/** Ungültige Prozessbelege dürfen keinen Stopp einleiten. */
import { expect, it } from 'vitest'
import { turnProcess } from '@src/main/adapters/turn-process'
it('verwirft Eigenprozess, fehlende Belege und Eskalation ohne vorherige Anforderung', async () => {
  const port = turnProcess()
  for (const pid of [1, process.pid, -1]) {
    expect(await port.stopTerminal!(pid, 'fremd', false)).toBe(false)
    expect(await port.stopTerminal!(pid, 'fremd', true)).toBe(false)
    expect(port.terminalPending!(pid, 'fremd')).toBe(false)
  }
})
