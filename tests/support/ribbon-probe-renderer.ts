/**
 * Der Renderer-Teil der Probe-Erweiterung mit Ribbon-Bereich (erweiterungen/18), nur in Tests: eine Liste der
 * Seitenleiste mit `focusList()`, ein Zähler, der dich zweimal braucht, und eine rechte Seitenleiste ihrer Seite
 * (erweiterungen/30).
 */
import { vi } from 'vitest'
import { computed, defineComponent, h, shallowRef } from 'vue'
import { defineRendererPlugin } from '@src/renderer/src/plugins/define'
import { ribbonProbe } from './ribbon-probe'

/**
 * Die Liste der Probe: eine Zeile, `focusList()` für „Gehe zu“ und die Schublade, dazu das Menü des „+“ der
 * Kopfzeile (`showAddMenu`, `addMenu`, erweiterungen/30): ein Menü mit einem Eintrag am Auslöser.
 */
const ProbeList = defineComponent({
  setup(_, { expose }) {
    const opener = shallowRef<HTMLElement>()
    const addMenu = computed(() => ({ open: opener.value !== undefined, id: 'probe-add-menu' }))
    expose({
      focusList: () => document.getElementById('probe-list')?.focus(),
      showAddMenu: (button: HTMLElement) => (opener.value = button),
      addMenu
    })
    return () => [
      h('ul', { id: 'probe-list', tabindex: -1 }, [h('li', 'Probe-Eintrag')]),
      opener.value ? h('div', { id: 'probe-add-menu', role: 'menu' }, [h('button', { role: 'menuitem' }, 'Neu')]) : null
    ]
  }
})

export const probeCount = vi.fn(() => ({ needs: 2 }))

/** Die rechte Seitenleiste der Probe-Seite (`pageAside`, erweiterungen/30). */
const ProbeAside = defineComponent({ setup: () => () => h('aside', { id: 'probe-aside' }, 'Probe-Seitenleiste') })

export const ribbonProbeRenderer = defineRendererPlugin(ribbonProbe, {
  pages: { 'probe-page': { component: { render: () => null } } },
  pageAside: { 'probe-page': { load: async () => ({ default: ProbeAside }) } },
  sidebarLists: { probe: ProbeList },
  ribbonCount: { probe: probeCount }
})
