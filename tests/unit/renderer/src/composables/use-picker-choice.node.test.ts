import { describe, expect, it, vi } from 'vitest'
import { session } from '@tests/unit/builders'
import { createDragMarks } from '@src/renderer/src/frame/drag-data'
import { usePickerChoice } from '@src/renderer/src/composables/use-picker-choice'

const free = session({ id: 'frei' })
const busy = session({ id: 'belegt' })

function setup(into = false) {
  const actions = {
    marks: createDragMarks(),
    sessionDragStarted: vi.fn(),
    chooseNewAtEdge: vi.fn(),
    chooseShellAtEdge: vi.fn(),
    chooseSessionAtEdge: vi.fn(),
    chooseShellInto: vi.fn(),
    chooseSessionInto: vi.fn()
  }
  const focusPlacement = vi.fn(async () => undefined)
  const picker = usePickerChoice(
    {
      sessions: () => [free, busy],
      unavailable: (one) => one.id === busy.id,
      shellAvailable: (id) => id === 't1',
      newCards: () => [
        { what: 'session', blocked: true },
        { what: 'shell', blocked: false }
      ],
      into: () => into,
      focusPlacement
    },
    actions
  )
  return { picker, actions, focusPlacement }
}

const arrow = (key: string) => ({ key, preventDefault: vi.fn() }) as unknown as KeyboardEvent

describe('usePickerChoice: wählen und platzieren im Popup (infrastructure/24)', () => {
  it('eine freie Session gewählt: Fokus auf die Seiten, Pfeiltaste legt sie an die Seite', async () => {
    const { picker, actions, focusPlacement } = setup()
    expect(picker.cannotChoose.value).toBe(true)
    await picker.select(free)
    expect(focusPlacement).toHaveBeenCalled()
    expect(picker.pressed.value).toBe(`session:${free.id}`)
    const event = arrow('ArrowLeft')
    picker.chooseByArrow(event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(actions.chooseSessionAtEdge).toHaveBeenCalledWith('left', free.id)
  })

  it('Gesperrtes lässt sich weder wählen noch platzieren', async () => {
    const { picker, actions } = setup()
    await picker.select(busy)
    await picker.selectShell({ id: 't2' })
    await picker.selectNew({ what: 'session', blocked: true })
    expect(picker.pressed.value).toBeUndefined()
    picker.choose('top')
    expect(actions.chooseSessionAtEdge).not.toHaveBeenCalled()
  })

  it('ein Terminal kommt in ein leeres Feld, eine neue Karte an die Seite; Pfeiltasten gelten nicht für ein leeres Feld', async () => {
    const { picker, actions } = setup(true)
    await picker.selectShell({ id: 't1' })
    picker.chooseInto()
    expect(actions.chooseShellInto).toHaveBeenCalledWith('t1')
    picker.chooseByArrow(arrow('ArrowUp'))
    expect(actions.chooseShellAtEdge).not.toHaveBeenCalled()
    await picker.selectNew({ what: 'shell', blocked: false })
    picker.choose('bottom')
    expect(actions.chooseNewAtEdge).toHaveBeenCalledWith('bottom', 'shell')
  })

  it('ziehen nur, was frei ist', () => {
    const { picker, actions } = setup()
    const transfer = () => ({ dataTransfer: { setData: vi.fn(), effectAllowed: '' }, preventDefault: vi.fn() })
    const blocked = transfer()
    picker.dragStart(blocked as unknown as DragEvent, busy)
    expect(blocked.preventDefault).toHaveBeenCalled()
    picker.dragShellStart(transfer() as unknown as DragEvent, { id: 't1' })
    picker.dragNewStart(transfer() as unknown as DragEvent, { what: 'shell', blocked: false })
    expect(actions.sessionDragStarted.mock.calls).toEqual([[{ shellId: 't1' }], [{ fresh: 'shell' }]])
  })
})
