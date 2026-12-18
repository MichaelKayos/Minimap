import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'

// Das Overlay im Store (git-integration): `showOverlay`, das ✕ und Esc über `closeOverlay`.

const file = (path: string): Content => ({ kind: 'file', path })
const remote: Content = { kind: 'gitRemoteBranches' }

let view: ReturnType<typeof useViewStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  void view.navigate({ type: 'show', content: file('a.md') })
})

describe('Overlay im Store', () => {
  it('hat ein ✕; closeOverlay schließt es und holt die Anordnung zurück', async () => {
    await view.showOverlay(remote)
    const pane = view.activePane!
    expect(view.view.kind).toBe('detail')
    expect(view.canClosePane(pane)).toBe(true)
    expect(view.closeOverlay(pane)).toBe(true)
    await Promise.resolve()
    expect(view.view.kind).toBe('open')
    expect(view.activeFile).toBe('a.md')
  })

  it('closeOverlay tut nichts ohne Overlay oder für ein anderes Feld', async () => {
    expect(view.closeOverlay(view.activePane!)).toBe(false)
    await view.showOverlay(remote)
    expect(view.closeOverlay('p99')).toBe(false)
    expect(view.view.kind).toBe('detail')
  })

  it('eine gewöhnliche Detailansicht mit einer Datei hat weiter kein ✕', async () => {
    await view.showDetail(file('b.md'))
    expect(view.canClosePane(view.activePane)).toBe(false)
  })
})
