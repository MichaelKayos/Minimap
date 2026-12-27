/**
 * Die eigene Ansicht einer Datei im Feld (erweiterungen/08, `contributes.paneKinds`): die Komponente der Inhaltsart
 * einer laufenden Erweiterung, erst beim Öffnen geladen, und ihr Hinweis. Folgt dem Schalter der Liste; ohne
 * Erweiterung `undefined`, das Feld zeigt die Datei als Text.
 */
import { computed, defineAsyncComponent, defineComponent, h, onMounted, type Component } from 'vue'
import { isPaneViewMode } from '../../../shared/extension-api/pane-kinds'
import type { LoadedPaneKind } from '../extensions/user-pane-kinds'
import type { PaneKindView } from '../frame/plugin-slots'
import { usePluginSlotsStore } from '../stores/plugin-slots'

/** Je Lader eine Komponente: Zwei Felder mit derselben Inhaltsart laden sie einmal. */
const components = new WeakMap<PaneKindView['load'], Component>()

function componentOf(load: PaneKindView['load']): Component {
  const known = components.get(load)
  if (known) return known
  // Ausdrücklich `default`: Ein Stellvertreter einer Nutzer-Erweiterung gibt ein schlichtes Objekt, kein Modul.
  const component = defineAsyncComponent(async () => (await load()).default as Component)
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

/** Ohne Ansicht aus dem Bündel: meldet `unavailable`, das Feld zeigt die Datei als Text. */
const unavailableView = defineComponent({
  emits: ['mode'],
  setup(_props, { emit }) {
    onMounted(() => emit('mode', 'unavailable'))
    return () => null
  }
})

/**
 * Die Hülle um die Ansicht einer Nutzer-Erweiterung (erweiterungen/24): reicht `path`, `pane` und `active` durch, gibt
 * das Kontextobjekt als `context`, `close` weiter und `mode` nur mit einem bekannten Wert (fremde Daten).
 */
export function extensionPaneShell(loaded: LoadedPaneKind | undefined): Component {
  if (!loaded) return unavailableView
  const { component, context } = loaded
  return defineComponent({
    props: ['path', 'pane', 'active'],
    emits: ['mode', 'close'],
    setup(props, { emit }) {
      const onMode = (mode: unknown) => (isPaneViewMode(mode) ? emit('mode', mode) : undefined)
      return () => h(component as Component, { ...props, context, onMode, onClose: () => emit('close') })
    }
  })
}
