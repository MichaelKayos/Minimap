/**
 * Die Reiter der Assistenten im Studio laden erst beim Zeigen (`design-studio.tabs`, erweiterungen/31): Einstieg und
 * Knopf der leeren Bühne als asynchrone Komponenten, Seitenleiste und Bühne über `load`. Im Test lädt sie
 * `preloadStudioTabs` vorab (`beforeAll`): Dann steht der Einstieg gleich beim Einhängen, und ein geöffneter Reiter
 * steht nach einem Takt (`flushPromises`), wie im Fenster nach dem ersten Mal. Sonst hinge ein Test am Tempo des
 * ersten dynamischen Imports.
 */
import { studioAssistantTabs } from '@src/renderer/src/plugins/studio-assistants/tabs'

/** Der Lader einer asynchronen Komponente von Vue (`defineAsyncComponent`); lädt sie und merkt sie sich. */
type AsyncComponent = { __asyncLoader?: () => Promise<unknown> }

export async function preloadStudioTabs(): Promise<void> {
  const read = studioAssistantTabs.tabs()
  if ('reason' in read) return
  for (const tab of read.value) {
    for (const part of [tab.panel, tab.stage]) await part?.load()
    for (const component of [tab.entry, tab.start]) await (component as AsyncComponent | undefined)?.__asyncLoader?.()
  }
}
