import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { tid } from '@tests/fakes/terminal-id'

// Die Kennung des Terminals einer Shell (terminal/77); die übrigen Fälle in shells.node.test.ts.

let shells: ReturnType<typeof useShellsStore>
beforeEach(() => {
  setActivePinia(createPinia())
  shells = useShellsStore()
})

it('merkt sich die Kennung ihres Terminals; dieselbe noch einmal ändert den Eintrag nicht', () => {
  shells.openNew()
  shells.terminalOpened('1', tid(3))
  const entry = shells.byId('1')
  shells.terminalOpened('1', tid(3))
  expect(shells.byId('1')).toBe(entry)
  expect(entry?.terminalId).toBe(tid(3))
})

it('eine unbekannte Shell bekommt keinen Eintrag', () => {
  shells.terminalOpened('2', tid(4))
  expect(shells.byId('2')).toBeUndefined()
})
