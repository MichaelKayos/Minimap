import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { Content } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'

/** Ein vorhandenes Terminal im Fenster „Daneben“ wählen: an eine Seite oder in ein leeres Feld. */

let drag: ReturnType<typeof useDragStore>
let shells: ReturnType<typeof useShellsStore>
let view: ReturnType<typeof useViewStore>

const file = (path: string): Content => ({ kind: 'file', path })
const shell: Content = { kind: 'shell', shell: 's1' }

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
  drag = useDragStore()
  shells = useShellsStore()
  view = useViewStore()
  shells.shells = [{ id: 's1', state: 'open', connected: true }]
  // Zwei Felder: p1 links mit a.md, p2 rechts mit b.md.
  void view.navigate({ type: 'show', content: file('a.md') })
  void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
})

describe('Terminal an einer gewählten Seite', () => {
  it('legt es in ein neues Feld neben dem Ausgangsfeld und schließt das Popup', () => {
    drag.openPicker('p1')
    drag.chooseShellAtEdge('bottom', 's1')
    expect(drag.pickerOpen).toBe(false)
    expect(view.contentOf('p3')).toEqual(shell)
    expect(view.contentOf('p1')).toEqual(file('a.md'))
  })

  it('ein unbekanntes Terminal teilt nichts', () => {
    drag.openPicker('p1')
    drag.chooseShellAtEdge('left', 'fehlt')
    expect(view.panes).toHaveLength(2)
  })

  it('ohne offenes Popup tut es nichts', () => {
    drag.chooseShellAtEdge('left', 's1')
    expect(view.panes).toHaveLength(2)
  })
})

describe('Terminal in ein leeres Feld', () => {
  beforeEach(() => {
    void view.navigate({ type: 'split', edge: 'bottom' })
  })

  it('füllt das Feld, aus dem das Popup kam', async () => {
    const empty = view.activePane
    drag.openPicker(empty, 'into')
    drag.chooseShellInto('s1')
    expect(drag.pickerOpen).toBe(false)
    await flushPromises()
    expect(view.contentOf(empty)).toEqual(shell)
  })

  it('ein unbekanntes Terminal lässt das Popup offen und das Feld leer', async () => {
    const empty = view.activePane
    drag.openPicker(empty, 'into')
    drag.chooseShellInto('fehlt')
    await flushPromises()
    expect(drag.pickerOpen).toBe(true)
    expect(view.contentOf(empty)).toBeUndefined()
  })
})
