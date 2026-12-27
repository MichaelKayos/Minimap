/**
 * Die Beispieldaten der Kern-Erweiterungen (erweiterungen/05): je Erweiterung eine Datei unter `plugins/`,
 * gefunden ohne Liste. `sample` füllt `npm run dev:web` und die Clickdummy-Werkbank (`sample-data.ts`),
 * `defaults` gibt den Komponententests die Antworten, ohne die eine Komponente warten würde (`fake-api.ts`).
 * Beides gilt nur, solange die Erweiterung in der Liste steht. Wer eine Erweiterung herausnimmt, löscht ihre
 * Datei hier mit; keine Sammelstelle unter `tests/` ändert sich.
 */
import { corePlugins } from '../../src/shared/plugins'
import type { FakeTransport } from '../support/fake-transport'

export interface PluginSample {
  /** Die `id` der Erweiterung. */
  plugin: string
  /** Reiche Beispieldaten für die Oberfläche ohne Hauptprozess. */
  sample?(fake: FakeTransport): void
  /** Die kleinsten Antworten für Komponententests. */
  defaults?(fake: Pick<FakeTransport, 'answer'>): void
}

const modules = import.meta.glob<{ sample: PluginSample }>('./plugins/*.ts', { eager: true })

/** Die Beiträge der Erweiterungen, die in der Liste stehen, in der Folge der Dateien. */
function listed(): readonly PluginSample[] {
  const plugins: readonly { id: string }[] = corePlugins
  const ids = new Set(plugins.map(({ id }) => id))
  return Object.values(modules)
    .map(({ sample }) => sample)
    .filter(({ plugin }) => ids.has(plugin))
}

export function samplePlugins(fake: FakeTransport): void {
  for (const plugin of listed()) plugin.sample?.(fake)
}

export function pluginDefaults(fake: Pick<FakeTransport, 'answer'>): void {
  for (const plugin of listed()) plugin.defaults?.(fake)
}
