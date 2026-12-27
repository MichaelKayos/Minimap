/**
 * Die Reiter des Studios (erweiterungen/36, Entscheidung 5): die, die andere Erweiterungen über `design-studio.tabs`
 * anbieten, in der Folge des Registers. Das Studio hat keine eigenen mehr; die Assistenten Interview, Recherche und
 * Ideen sind die Kern-Erweiterung `studio-assistants` (erweiterungen/31). Nur die Komponenten des Studios
 * (`StudioPanel.vue`, `StudioView.vue`) und sein Store lesen die Fähigkeit.
 *
 * Ein Anbieter, der `unavailable` antwortet (Bündel einer Nutzer-Erweiterung noch nicht geladen), hat keine Reiter;
 * er rechnet reaktiv neu, sobald es da ist. Geht ein Anbieter aus, fällt er aus dem Store `capabilities`; war einer
 * seiner Reiter offen, ruft das Studio `close` (`useStudioTabs`).
 *
 * Ohne Komponenten: Der Store `studio` liegt im Einstieg und schließt beim Öffnen eines Browser-Tabs die Reiter auf
 * der Bühne.
 */
import { computed, defineAsyncComponent, watch, type Component, type ComputedRef } from 'vue'
import type { ImplOf } from '../../../shared/capabilities'
import type { StudioTabParts } from '../../../shared/capabilities/design-studio-tabs'
import { useCapabilitiesStore } from '../stores/capabilities'

/** Ein Teil, der die Seitenleiste oder die Bühne einnimmt: erst beim Zeigen geladen. */
type TabPart = { readonly load: () => Promise<{ default: object }> }

export interface StudioTab {
  /** Eindeutig über alle Anbieter: Anbieter und `id`. */
  readonly key: string
  readonly id: string
  readonly entry?: object | undefined
  readonly panel?: TabPart | undefined
  readonly stage?: TabPart | undefined
  /** Ein Knopf auf der leeren Bühne (erweiterungen/31). */
  readonly start?: object | undefined
  readonly open: () => boolean
  readonly close: () => void
}

type Provider = ImplOf<'design-studio.tabs', 'renderer'>

/** Je Anbieter eine feste Nummer, damit die Schlüssel seiner Reiter bleiben, wenn ein anderer geht. */
const providerKeys = new WeakMap<object, number>()
let nextProvider = 0
const providerKey = (provider: object): number => {
  const known = providerKeys.get(provider)
  if (known !== undefined) return known
  nextProvider += 1
  providerKeys.set(provider, nextProvider)
  return nextProvider
}

/** Die Reiter eines Anbieters; `unavailable` heißt: keine. */
function tabsOf(provider: Provider): StudioTab[] {
  const read = provider.tabs()
  if ('reason' in read) return []
  const key = providerKey(provider)
  return read.value.map((tab: StudioTabParts) => ({
    ...tab,
    key: `${key}:${tab.id}`,
    open: () => {
      const open = provider.open(tab.id)
      return 'value' in open && open.value
    },
    close: () => void provider.close(tab.id)
  }))
}

/** Die Reiter der Anbieter von `design-studio.tabs`, reaktiv. */
export function providedTabs(): StudioTab[] {
  return useCapabilitiesStore().all('design-studio.tabs').flatMap(tabsOf)
}

/** Schließt die offenen Reiter der Anbieter auf der Bühne: Ein Browser-Tab wird aktiv. */
export function closeProvidedStages(): void {
  for (const tab of providedTabs()) if (tab.stage && tab.open()) tab.close()
}

/**
 * Alle Reiter der Anbieter. Geht ein Anbieter aus, während einer seiner Reiter offen ist, schließt das Studio ihn
 * (sein Store bleibt sonst offen und zeigte ihn beim Wiederkommen).
 */
export function useStudioTabs(): ComputedRef<readonly StudioTab[]> {
  const tabs = computed(() => providedTabs())
  watch(tabs, (now, before) => {
    const keys = new Set(now.map(({ key }) => key))
    for (const tab of before) if (!keys.has(tab.key) && tab.open()) tab.close()
  })
  return tabs
}

/** Je Ladefunktion eine asynchrone Komponente, damit ein Teil nicht bei jeder Rechnung neu einhängt. */
const loaded = new WeakMap<object, Component>()

/** Die Komponente eines Teils. Anbieter geben `load` als feste Funktion (Konstante im Modul). */
export function partComponent(part: TabPart): Component {
  const known = loaded.get(part.load)
  if (known) return known
  const component = defineAsyncComponent(async () => (await part.load()).default as Component)
  loaded.set(part.load, component)
  return component
}

/**
 * Ein Einstieg oder ein Knopf der leeren Bühne, der erst beim Zeigen lädt (erweiterungen/31): Anbieter geben ihn so
 * in `tabs()`, ohne selbst Vue zu importieren.
 */
export function lazyTabComponent(load: () => Promise<{ default: object }>): object {
  return defineAsyncComponent(async () => (await load()).default as Component)
}

/** Der erste offene Reiter mit diesem Teil. */
export const openWith = (tabs: readonly StudioTab[], part: 'panel' | 'stage'): StudioTab | undefined =>
  tabs.find((tab) => tab[part] !== undefined && tab.open())
