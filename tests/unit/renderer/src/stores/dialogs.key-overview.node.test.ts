import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

let dialogs: ReturnType<typeof useDialogsStore>
let overlays: ReturnType<typeof useOverlaysStore>
beforeEach(() => {
  setActivePinia(createPinia())
  dialogs = useDialogsStore()
  overlays = useOverlaysStore()
})

describe('Die Übersicht der Tastenkürzel im Store (hotkeys-anzeigen/03)', () => {
  it('öffnet als Dialog im Stapel, nicht als Suche', () => {
    expect(dialogs.openKeyOverview()).toBe(true)
    expect(dialogs.open).toEqual({ kind: 'key-overview' })
    expect(overlays.stack.map(({ kind }) => kind)).toEqual(['dialog'])
    expect(dialogs.busy()).toBe(true)
  })

  it('öffnet nicht über einem anderen Dialog, einer Suche, einem Menü oder einer Rückfrage', () => {
    dialogs.show({ kind: 'autopilot' })
    expect(dialogs.openKeyOverview()).toBe(false)
    dialogs.close()
    dialogs.openAppSearch()
    expect(dialogs.openKeyOverview()).toBe(false)
    expect(dialogs.open).toEqual({ kind: 'app-search', tab: 'all' })
    dialogs.close()
    const menu = overlays.open('menu')
    expect(dialogs.openKeyOverview()).toBe(false)
    overlays.close(menu)
    void dialogs.confirm({ title: 'Beenden?', action: 'Beenden' })
    expect(dialogs.openKeyOverview()).toBe(false)
    expect(dialogs.open).toBeUndefined()
  })

  it('macht der Suche keinen Platz: Ist sie offen, öffnet die Suche nicht', () => {
    dialogs.openKeyOverview()
    expect(dialogs.openAppSearch()).toBe(false)
    expect(dialogs.open).toEqual({ kind: 'key-overview' })
  })

  it('schaltet um: zu öffnet, offen schließt', () => {
    expect(dialogs.toggleKeyOverview()).toBe(true)
    expect(dialogs.open).toEqual({ kind: 'key-overview' })
    expect(dialogs.toggleKeyOverview()).toBe(false)
    expect(dialogs.open).toBeUndefined()
    expect(overlays.covered).toBe(false)
  })

  it('schließt beim Umschalten keinen anderen Dialog', () => {
    dialogs.show({ kind: 'autopilot' })
    expect(dialogs.toggleKeyOverview()).toBe(false)
    expect(dialogs.open).toEqual({ kind: 'autopilot' })
  })

  it('schließt beim Umschalten nicht, wenn etwas über ihr liegt: Rückfrage oder Menü', () => {
    dialogs.openKeyOverview()
    void dialogs.confirm({ title: 'Beenden?', action: 'Beenden' })
    expect(dialogs.toggleKeyOverview()).toBe(true)
    expect(dialogs.open).toEqual({ kind: 'key-overview' })
    dialogs.answer(false)
    const menu = overlays.open('menu')
    expect(dialogs.toggleKeyOverview()).toBe(true)
    expect(dialogs.open).toEqual({ kind: 'key-overview' })
    overlays.close(menu)
    expect(dialogs.toggleKeyOverview()).toBe(false)
    expect(dialogs.open).toBeUndefined()
  })

  it('schließt beim Umschalten, wenn oben ihr eigener Rahmen liegt (`ModalDialog` meldet sich als Dialog an)', () => {
    dialogs.openKeyOverview()
    const frame = overlays.open('dialog')
    expect(dialogs.toggleKeyOverview()).toBe(false)
    expect(dialogs.open).toBeUndefined()
    overlays.close(frame)
  })
})
