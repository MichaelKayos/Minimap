/**
 * Der Renderer-Teil der Probe-Erweiterung mit Ribbon-Bereich (erweiterungen/18), nur in Tests: eine Liste der
 * Seitenleiste mit `focusList()` und ein Zähler, der dich zweimal braucht.
 */
import { vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { defineRendererPlugin } from '@src/renderer/src/plugins/define'
import { ribbonProbe } from './ribbon-probe'

/** Die Liste der Probe: eine Zeile, `focusList()` für „Gehe zu“ und die Schublade. */
const ProbeList = defineComponent({
  setup(_, { expose }) {
    expose({ focusList: () => document.getElementById('probe-list')?.focus() })
    return () => h('ul', { id: 'probe-list', tabindex: -1 }, [h('li', 'Probe-Eintrag')])
  }
})

export const probeCount = vi.fn(() => ({ needs: 2 }))

export const ribbonProbeRenderer = defineRendererPlugin(ribbonProbe, {
  pages: { 'probe-page': { component: { render: () => null } } },
  commands: {},
  sidebarLists: { probe: ProbeList },
  ribbonCount: { probe: probeCount }
})
