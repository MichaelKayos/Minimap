import { describe, expect, it, vi } from 'vitest'
import { runningShells, SHELL_PROGRAMS_LIMIT_MS } from '../../../../src/main/quit/running-shells'
import type { Page } from '../../../../src/main/ports/page'

const owner = { id: 3 } as Page

describe('Shells mit laufendem Programm zählen (terminal/44)', () => {
  it('zählt nur, wo ein Programm läuft, auch ohne Namen; mit Zeitgrenze, ohne Fenster für alle', async () => {
    const shellPrograms = vi.fn(async () => [
      { owner, shellId: 'a', program: { running: true, command: 'npm run dev' } },
      { owner, shellId: 'b', program: { running: false } },
      { owner, shellId: 'c', program: { running: true } }
    ])
    expect(await runningShells({ shellPrograms })).toBe(2)
    expect(shellPrograms).toHaveBeenCalledWith({ limitMs: SHELL_PROGRAMS_LIMIT_MS })
  })

  it('mit Fenster nur dessen Shells', async () => {
    const shellPrograms = vi.fn(async () => [])
    expect(await runningShells({ shellPrograms }, owner)).toBe(0)
    expect(shellPrograms).toHaveBeenCalledWith({ owner, limitMs: SHELL_PROGRAMS_LIMIT_MS })
  })
})
