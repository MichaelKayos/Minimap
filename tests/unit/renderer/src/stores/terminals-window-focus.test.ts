import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import type { ResumeSessionResult } from '@src/shared/session'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'

it('öffnet bei einer verspäteten Suche nach einem anderen Fenster nicht mehr das frühere lokale Feld', async () => {
  const api = fakeApi()
  let answer!: (result: false) => void
  const pending = new Promise<false>((resolve) => (answer = resolve))
  api.terminal.showElsewhere.mockReturnValueOnce(pending).mockResolvedValue(false)
  setActivePinia(createPinia())
  const sessionPanes = useSessionPanesStore()
  const view = useViewStore()

  const first = sessionPanes.open(sid('frueher'))
  await sessionPanes.open(sid('spaeter'))
  answer(false)
  await first

  expect(view.activeTerminal).toBe('spaeter')
})

it.each(['Öffnen', 'A-B-A', 'Fokus'] as const)(
  'benutzt eine verspätete Freigabe nach neuer Absicht nicht (%s)',
  async (change) => {
    const api = fakeApi()
    let answer!: (result: { permit: number }) => void
    const pending = new Promise<{ permit: number }>((resolve) => (answer = resolve))
    api.terminal.showElsewhere.mockReturnValueOnce(pending).mockResolvedValue(false)
    api.terminal.focusElsewhere.mockResolvedValue(true)
    setActivePinia(createPinia())
    const sessionPanes = useSessionPanesStore()
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    const button = document.createElement('button')
    document.body.append(button)
    try {
      const first = sessionPanes.open(sid('frueher'))
      if (change === 'Öffnen') await sessionPanes.open(sid('spaeter'))
      if (change === 'A-B-A') {
        await viewOpen.showFile('neu.md')
        await view.navigate({ type: 'leave' })
      }
      if (change === 'Fokus') button.focus()
      answer({ permit: 1 })
      await first
      expect(api.terminal.focusElsewhere).not.toHaveBeenCalled()
    } finally {
      button.remove()
    }
  }
)

it('folgt einem Attach in ein anderes Fenster nach dem absichtlichen Abbau seines Felds', async () => {
  const api = fakeApi()
  api.terminal.showElsewhere.mockResolvedValue({ permit: 10 })
  api.terminal.focusElsewhere.mockResolvedValue(true)
  setActivePinia(createPinia())
  const terminals = useTerminalsStore()
  const view = useViewStore()
  const sessionId = sid('hier')
  terminals.show(sessionId)

  await terminals.leaveToOtherWindow(sessionId)

  expect(view.activeTerminal).toBeUndefined()
  expect(api.terminal.showElsewhere).toHaveBeenCalledExactlyOnceWith(sessionId)
  expect(api.terminal.focusElsewhere).toHaveBeenCalledExactlyOnceWith(10)
})

it.each([false, true])(
  'folgt einem fremden Fortsetzen nur beim aktuellen Wunsch (Feldwechsel: %s)',
  async (switches) => {
    const api = fakeApi()
    let answer!: (result: ResumeSessionResult) => void
    const pending = new Promise<ResumeSessionResult>((resolve) => (answer = resolve))
    api.sessions.resume.mockReturnValue(pending)
    api.terminal.showElsewhere.mockResolvedValue({ permit: 3 })
    api.terminal.focusElsewhere.mockResolvedValue(true)
    setActivePinia(createPinia())
    const terminals = useTerminalsStore()
    const sessionId = sid('anders')
    const resuming = terminals.resume(sessionId)
    if (switches) await useViewOpenStore().showFile('später.md')
    answer({ outcome: 'elsewhere' })
    await resuming

    if (switches) {
      expect(api.terminal.showElsewhere).not.toHaveBeenCalled()
      expect(api.terminal.focusElsewhere).not.toHaveBeenCalled()
    } else {
      expect(api.terminal.showElsewhere).toHaveBeenCalledExactlyOnceWith({ sessionId, includeResuming: true })
      expect(api.terminal.focusElsewhere).toHaveBeenCalledExactlyOnceWith(3)
    }
  }
)
