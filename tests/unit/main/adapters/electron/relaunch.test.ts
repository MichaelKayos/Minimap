/** Neu starten mit oder ohne Erweiterungen (erweiterungen/12, Q23): dieselben Argumente, der Schalter je nach Wahl. */
import { describe, expect, it, vi } from 'vitest'

const relaunch = vi.hoisted(() => vi.fn())
vi.mock('electron', () => ({ app: { relaunch } }))

import { relaunchApp, relaunchArgs } from '@src/main/adapters/electron/relaunch'

describe('Neustart mit oder ohne Erweiterungen (erweiterungen/12)', () => {
  it('setzt --safe-mode für den abgesicherten Start und nimmt ihn für den normalen weg', () => {
    expect(relaunchArgs(['/app/minimap', '--inspect'], true)).toEqual(['--inspect', '--safe-mode'])
    expect(relaunchArgs(['/app/minimap', '--safe-mode', '--inspect'], false)).toEqual(['--inspect'])
    expect(relaunchArgs(['/app/minimap', '--safe-mode'], true)).toEqual(['--safe-mode'])
  })

  it('merkt den Start bei Electron vor', () => {
    relaunchApp(true)
    expect(relaunch).toHaveBeenCalledWith({ args: expect.arrayContaining(['--safe-mode']) })
  })
})
