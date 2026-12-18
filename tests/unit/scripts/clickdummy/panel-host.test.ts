// Das Panel „Prototyp“ bleibt bedienbar, während die App einen modalen Dialog zeigt (user-interface/17): Der Browser macht
// sonst alles außerhalb des Dialogs inert. Das Panel zieht darum in den obersten offenen Dialog und danach zurück.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { keepPanelReachable } from '@clickdummy/panel-host'

let stop: () => void = () => undefined
let panel: HTMLElement

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>'
  panel = document.createElement('div')
  panel.id = 'clickdummy-panel'
  document.body.append(panel)
  stop = keepPanelReachable(panel)
})
afterEach(() => stop())

describe('keepPanelReachable', () => {
  it('zieht das Panel in einen geöffneten Dialog und beim Schließen zurück an den Body', async () => {
    const dialog = document.createElement('dialog')
    document.querySelector('#app')?.append(dialog)
    dialog.showModal()
    await settle()
    expect(panel.parentElement).toBe(dialog)

    dialog.close()
    await settle()
    expect(panel.parentElement).toBe(document.body)
  })

  it('holt das Panel zurück, wenn die App den Dialog samt Panel entfernt', async () => {
    const dialog = document.createElement('dialog')
    document.querySelector('#app')?.append(dialog)
    dialog.showModal()
    await settle()

    dialog.remove()
    await settle()
    expect(panel.parentElement).toBe(document.body)
  })

  it('nimmt von zwei offenen Dialogen den späteren im Dokument, wie die App sie stapelt', async () => {
    const [first, second] = [document.createElement('dialog'), document.createElement('dialog')]
    document.querySelector('#app')?.append(first, second)
    first.showModal()
    second.showModal()
    await settle()
    expect(panel.parentElement).toBe(second)
  })

  it('holt ein Panel nicht zurück, das jemand anderes vom Body entfernt hat', async () => {
    document.body.innerHTML = '<div id="app"></div>'
    await settle()
    expect(panel.isConnected).toBe(false)
  })
})
