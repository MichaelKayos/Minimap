import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'

describe('Aufbau bis zum ersten Bild', () => {
  it.each(['gleich', 'wechselt', 'zurück'] as const)(
    'verwirft verspätetes Einfügen beim Aufbau nur bei Feldwechsel (%s)',
    async (how) => {
      const api = fakeApi()
      api.terminal.showElsewhere.mockResolvedValue(false)
      setActivePinia(createPinia())
      const store = useTerminalsStore()
      const sessionPanes = useSessionPanesStore()
      await sessionPanes.open(sid('a'))
      store.buildStarted(sid('a'))
      let paste!: (text: string) => void
      api.clipboard.readText.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
      store.typeAhead(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }), sid('a'))

      if (how !== 'gleich') await sessionPanes.open(sid('b'))
      if (how === 'zurück') await sessionPanes.open(sid('a'))
      paste('verspätet')
      await Promise.resolve()

      expect(store.takeTyped(sid('a'))).toBe(how === 'gleich' ? 'verspätet' : '')
    }
  )
})
