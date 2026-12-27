/**
 * Der Zähler des Ribbon-Bereichs `studio` (erweiterungen/36, vorher `ribbon-counts.ts` im Rahmen): offene
 * Rückmeldungen über alle Prototypen als Wort, sonst die Zahl der Prototypen. Die Dateien der Designsysteme sind keine
 * Prototypen (D9). Liest Stores, keine Composables.
 */
import { m } from '../../composables/use-i18n'
import type { PluginAreaCount } from '../../frame/ribbon-counts'
import { useStudioStore } from '../../stores/studio'
import { listedPrototypes } from '../../studio/studio-rows'

export function studioRibbonCount(): PluginAreaCount {
  const { prototypes } = useStudioStore()
  const openNotes = prototypes.reduce((sum, entry) => sum + entry.openNotes, 0)
  return openNotes ? { word: m().studio.openNotes(openNotes) } : { count: listedPrototypes(prototypes).length }
}
