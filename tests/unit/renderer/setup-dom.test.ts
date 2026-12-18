import { describe, expect, it } from 'vitest'
import { defineAsyncComponent, defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { probe } from './async-probe/loaded'

// Verzögert geladene Komponenten (infrastructure/27): `setup-dom.ts` wartet nach jedem Test auf alle Importe, die noch
// laufen. Ohne das endete der Import der Probe erst nach dem Test, und Vitest brach den Lauf nach dem Abbau ab.

const Host = defineComponent({
  name: 'ProbeHost',
  setup: () => () => h(defineAsyncComponent(() => import('./async-probe/slow-component')))
})

describe('setup-dom: verzögert geladene Komponenten', () => {
  it('ein Test startet den Import und endet, ohne auf ihn zu warten', () => {
    mountWithApp(Host)
    expect(probe.loaded).toBe(false)
  })

  it('der nächste Test beginnt erst, wenn der Import samt seinen Importen fertig ist', () => {
    expect(probe.loaded).toBe(true)
  })
})
