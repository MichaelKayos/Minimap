import { createPinia, getActivePinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, onMounted, onUnmounted } from 'vue'
import { mountWithApp } from '@tests/unit/mount'

// Nachläufer (infrastructure/27): Ein Fall, dessen Frist abläuft, läuft im Worker weiter, und ohne Isolation teilen sich
// die Dateien eines Workers Pinia und Fenster. Hängt er erst nach dem Aufräumen seiner Datei eine Komponente ein oder
// setzt eine Pinia, erbten das die folgenden Dateien. `forgetApp` (aus `setup-dom.ts` vor und nach jeder Datei) räumt
// beides ab, auch wenn die Datei danach frische Module hat (`vi.mock`, siehe `mocks-modules.ts`).

let listening = 0
const Listener = defineComponent({
  setup() {
    const count = () => listening++
    onMounted(() => window.addEventListener('keydown', count))
    onUnmounted(() => window.removeEventListener('keydown', count))
    return () => h('div')
  }
})

const keydown = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))

describe('setup-dom: was eine frühere Datei hinterlässt', () => {
  it('hängt aus, was ein anderes Exemplar der Montagehilfe eingehängt hat, und vergisst die aktive Pinia', async () => {
    // Ein zweites Exemplar des Moduls, wie es eine Datei mit `vi.mock` nach `vi.resetModules` bekommt.
    const path = '@tests/unit/mount?fresh'
    const fresh = (await import(/* @vite-ignore */ path)) as typeof import('@tests/unit/mount')
    mountWithApp(Listener, { attach: true })
    setActivePinia(createPinia())
    keydown()
    expect(listening).toBe(1)

    fresh.forgetApp()

    keydown()
    expect(listening).toBe(1)
    expect(getActivePinia()).toBeUndefined()
  })
})
