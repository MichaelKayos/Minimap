/**
 * Die eigene Ansicht einer Datei im Feld (erweiterungen/08, `contributes.paneKinds`): die Komponente der Inhaltsart
 * einer laufenden Erweiterung, erst beim Öffnen geladen, und ihr Hinweis. Folgt dem Schalter der Liste; ohne
 * Erweiterung `undefined`, das Feld zeigt die Datei als Text.
 */
import { computed, defineAsyncComponent, type Component } from 'vue'
import type { PaneKindView } from '../frame/plugin-slots'
import { usePluginSlotsStore } from '../stores/plugin-slots'

/** Je Lader eine Komponente: Zwei Felder mit derselben Inhaltsart laden sie einmal. */
const components = new WeakMap<PaneKindView['load'], Component>()

function componentOf(load: PaneKindView['load']): Component {
  const known = components.get(load)
  if (known) return known
  const component = defineAsyncComponent(load as () => Promise<{ default: Component }>)
  components.set(load, component)
  return component
}

export function usePaneKindView(name: string) {
  const slots = usePluginSlotsStore()
  return computed(() => {
    const view = slots.paneKindView(name)
    return view ? { component: componentOf(view.load), banner: view.banner } : undefined
  })
}
