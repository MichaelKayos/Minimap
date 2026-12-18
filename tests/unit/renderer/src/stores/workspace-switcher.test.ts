import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useWorkspaceSwitcherStore } from '@src/renderer/src/stores/workspace-switcher'

let ui: ReturnType<typeof useWorkspaceSwitcherStore>
beforeEach(() => {
  setActivePinia(createPinia())
  ui = useWorkspaceSwitcherStore()
})
afterEach(() => document.body.replaceChildren())

function button(html: string): HTMLButtonElement {
  document.body.innerHTML = html + '<input id="anderswo">'
  const found = document.querySelector('button')
  if (!found) throw new Error('Knopf fehlt')
  return found
}

describe('closeAfterSwitch', () => {
  it('gibt den Fokus einem Auslöser außerhalb der Felder zurück', async () => {
    const origin = button('<header><button>Workspace</button></header>')
    ui.show(origin, 'end')
    document.querySelector<HTMLElement>('#anderswo')?.focus()
    ui.closeAfterSwitch()
    await nextTick()
    expect(ui.open).toBe(false)
    expect(document.activeElement).toBe(origin)
  })

  it('lässt den Fokus, wenn der Auslöser in einem Feld lag: Dort gilt das aktive Feld der neuen Anordnung', async () => {
    const origin = button('<section data-pane="p1"><button>Inhalt</button></section>')
    ui.show(origin, 'start')
    const elsewhere = document.querySelector<HTMLElement>('#anderswo')
    elsewhere?.focus()
    ui.closeAfterSwitch()
    await nextTick()
    expect(ui.open).toBe(false)
    expect(document.activeElement).toBe(elsewhere)
  })
})
