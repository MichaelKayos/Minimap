import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { paneIdOf, type PaneId } from '@src/shared/pane'
import type { Pane } from '@src/renderer/src/frame/layout'
import { usePaneAnnouncer } from '@src/renderer/src/composables/use-pane-announcer'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../../builders'

const panes: Pane[] = [
  { kind: 'pane', id: paneIdOf(1), content: { kind: 'session', id: sid('s1'), reading: false } },
  { kind: 'pane', id: paneIdOf(2), content: { kind: 'shell', shell: 'x' } },
  { kind: 'pane', id: paneIdOf(3) }
]

function setup() {
  const view = reactive({ panes, activePane: paneIdOf(1) as PaneId | undefined, paneMoves: 0 })
  const announce = vi.fn()
  usePaneAnnouncer({
    view,
    sessions: () => [session({ id: 's1', title: 'Plan' })],
    build: () => undefined,
    shells: { byId: () => undefined, titleOf: (id) => 'Terminal ' + id },
    announce
  })
  return { view, announce }
}

describe('usePaneAnnouncer: Ansage beim Wechsel des Feldes (infrastructure/27)', () => {
  it('sagt ein anderes Feld mit Position, Titel und Status an; ein Terminal ohne Eintrag gilt als beendet', async () => {
    const { view, announce } = setup()
    view.activePane = paneIdOf(2)
    await nextTick()
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(/2.*3.*Terminal x.*beendet/))
    view.activePane = paneIdOf(1)
    await nextTick()
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(/1.*3.*Plan/))
  })

  it('ein verschobenes Feld wird erneut angesagt, ein leeres mit seinem Namen', async () => {
    const { view, announce } = setup()
    view.activePane = paneIdOf(3)
    await nextTick()
    announce.mockClear()
    view.paneMoves += 1
    await nextTick()
    expect(announce).toHaveBeenCalledOnce()
    expect(announce.mock.calls[0]?.[0]).toMatch(/^Feld 3 von 3/)
  })
})
