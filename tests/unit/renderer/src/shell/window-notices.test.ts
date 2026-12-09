import { expect, it, vi } from 'vitest'
import { onWindowNotice, receiveNotice } from '../../../../../src/renderer/src/shell/window-notices'

it('hält Hinweise fest, solange keine Ansicht sie zeigt, und gibt sie der nächsten (Nachlauf 02)', () => {
  // Das Fenster zeigt „claude fehlt“: niemand zeigt Hinweise.
  receiveNotice({ message: 'früh' })
  const shown = vi.fn()
  const stop = onWindowNotice(shown)
  expect(shown).toHaveBeenCalledWith({ message: 'früh' })
  receiveNotice({ message: 'später', detail: 'Grund' })
  expect(shown).toHaveBeenLastCalledWith({ message: 'später', detail: 'Grund' })
  stop()
  receiveNotice({ message: 'danach' })
  expect(shown).toHaveBeenCalledTimes(2)
  const next = vi.fn()
  onWindowNotice(next)
  expect(next).toHaveBeenCalledExactlyOnceWith({ message: 'danach' })
})
