import { watch } from 'vue'

/**
 * Der Titel der Seite: nur der Reiter. Titel von Sessions kämen sonst in den Verlauf des Browsers und blieben dort nach
 * dem Trennen.
 */
export function usePageTitle(name: () => string | undefined): void {
  watch(name, (tab) => (document.title = tab ? `${tab} · Minimap` : 'Minimap'), { immediate: true })
}
