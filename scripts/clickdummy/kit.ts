/**
 * Das Kit der Clickdummy-Werkbank (user-interface/14, .scratch/user-interface/specs/clickdummy-werkbank.md): Ein Clickdummy setzt
 * echte Komponenten, Stores, Texte und Stile der App zusammen, mit dem falschen Transport und den Beispieldaten aus
 * tests/web/ (wie `npm run dev:web`). Kein Teil der App: `src/` importiert nichts von hier.
 *
 * Die Reihenfolge zählt: `src/renderer/src/app/api.ts` liest `window.minimap` beim Laden. Darum lädt
 * `mountClickdummy` die Wurzel erst, nachdem es `window.minimap` gesetzt hat, und ein Einstieg (`main.ts`) importiert
 * Komponenten nie selbst, sondern nur über `root`, etwa `root: () => import('./Entwurf.vue')`.
 *
 * Dazu kommt das Panel „Prototyp“ (user-interface/15): benannte Zustände über den Hash (`#<zustand>`, `&panel`), Schalter für
 * Randfälle, die Lastdaten über `#last`, das Protokoll der Schreibzugriffe und „Zurücksetzen“ (siehe workbench.ts). Über
 * einem modalen Dialog der App bleibt das Panel bedienbar (panel-host.ts).
 */
import { createPinia } from 'pinia'
import { createApp, type App, type Component } from 'vue'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { createApi } from '@src/shared/contract/client'
import { createSampleTransport } from '@tests/web/sample-data'
import { keepPanelReachable } from './panel-host'
import PrototypePanel from './PrototypePanel.vue'
import {
  createWorkbench,
  type ClickdummyData,
  type SampleTransport,
  type Workbench,
  type WorkbenchOptions
} from './workbench'
import { logWrites } from './write-log'
import '@src/renderer/src/styles.css'
import '@src/renderer/src/sessions/status.css'

export type { ClickdummyData, EdgeCase } from './workbench'

export interface ClickdummyOptions extends WorkbenchOptions {
  /** Die Wurzelkomponente, geladen erst nach `window.minimap`. */
  root: () => Promise<{ default: Component }>
  data?: ClickdummyData
}

let current: Workbench | undefined

/**
 * Die Steuerung des eingehängten Clickdummys für seine Komponenten: `state` (lesen und wechseln), `isOn(randfall)`,
 * `load`. Erst nach `mountClickdummy` verfügbar, also in allem, was `root` lädt.
 */
export function useClickdummy(): Workbench {
  if (!current) throw new Error('useClickdummy() erst nach mountClickdummy(), in einer Komponente aus `root`.')
  return current
}

/**
 * Hängt den Clickdummy in `#app` ein und das Panel „Prototyp“ daneben, außerhalb der App-Fläche; gibt die Vue-App, den
 * Transport und die Steuerung zurück. Die Daten bauen sich auf aus den Beispieldaten, `data`, mit `#last` `loadData`
 * und den Daten der eingeschalteten Randfälle, in dieser Reihenfolge. System und Sprache kommen aus dem Hash oder den
 * Optionen (`host`, `language`).
 */
export async function mountClickdummy(
  options: ClickdummyOptions
): Promise<{ app: App; sample: SampleTransport; workbench: Workbench }> {
  const workbench = createWorkbench(options)
  const { language, host } = workbench
  current = workbench
  const sample = createSampleTransport('environment', language, { id: host })
  options.data?.(sample)
  if (workbench.load) options.loadData?.(sample)
  for (const name of workbench.edgeCases) options.edgeCases?.[name]?.data?.(sample)
  window.minimap = { ...createApi(logWrites(sample.transport, workbench.record)), pathOfFile: () => '' }
  setLanguage(language)
  const { default: root } = await options.root()
  const app = createApp(root)
  app.use(createPinia()).mount('#app')
  const panel = document.createElement('div')
  panel.id = 'clickdummy-panel'
  // Kein eigener Kasten: Im Dialog der App (panel-host.ts) stünde er sonst in dessen Layout.
  panel.style.display = 'contents'
  document.body.append(panel)
  const stopHost = keepPanelReachable(panel)
  const panelApp = createApp(PrototypePanel, { workbench })
  panelApp.mount(panel)
  app.onUnmount(() => {
    stopHost()
    panelApp.unmount()
    panel.remove()
    workbench.stop()
  })
  return { app, sample, workbench }
}
