import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import type { Content } from '@src/renderer/src/frame/layout'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'

const file = (path: string): Content => ({ kind: 'file', path })
const shell = (id: string): Content => ({ kind: 'shell', shell: id })

let view: ReturnType<typeof useViewStore>
let shells: ReturnType<typeof useShellsStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  shells = useShellsStore()
})

const contents = (): (Content | undefined)[] => view.panes.map(({ content }) => content)

describe('„Zeigen“ im Systemmonitor (systemmonitor/02)', () => {
  it('`shell.show` öffnet das Feld der Shell über navigate; eine unbekannte öffnet nichts', async () => {
    void view.navigate([{ type: 'workspace' }, { type: 'open', content: file('a.md'), edge: 'right' }])
    shells.openNew()
    void view.navigate({ type: 'activate', pane: view.panes[0]!.id })
    shells.follow()
    fakeApi().emit('shell.show', '1')
    await nextTick()
    expect(view.activePane).toBe(shells.paneOf('1'))
    fakeApi().emit('shell.show', 'fremd')
    await nextTick()
    expect(contents()).toEqual([file('a.md'), shell('1')])
  })
})
