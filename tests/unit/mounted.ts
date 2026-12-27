/**
 * Was `mountWithApp` (`mount.ts`) eingehängt hat, und das Aufräumen danach. Eine eigene Datei, damit `setup-dom.ts` sie
 * vor jeder Testdatei laden kann, ohne die Montagehilfe: Die lädt die Erweiterungen der Oberfläche
 * (`providePluginSlots`) und damit Stores und deren Module. Geladen im Setup hingen sie noch an den echten Modulen,
 * bevor eine Datei sie mit `vi.mock` ersetzt.
 */
import type { VueWrapper } from '@vue/test-utils'
import { setActivePinia } from 'pinia'

const leftovers = Symbol.for('minimap.tests.mounted')

// Auf `globalThis`, nicht im Modul: Eine Datei mit `vi.mock` bekommt frische Module (`mocks-modules.ts`) und damit ein
// neues Exemplar dieser Datei; ihr Aufräumen muss auch finden, was das alte Exemplar eingehängt hat.
export const mounted: VueWrapper[] = ((globalThis as Record<symbol, VueWrapper[] | undefined>)[leftovers] ??= [])

/**
 * Hängt nach einer Testdatei aus, was ihre Tests eingehängt gelassen haben (`setup-dom.ts`): Im Projekt `dom` teilen
 * sich die Dateien eines Workers das Fenster, und eine noch eingehängte Komponente hörte dort weiter auf Tasten.
 */
export function unmountLeftovers(): void {
  for (const wrapper of mounted.splice(0)) {
    if (!(wrapper.vm.$ as { isUnmounted: boolean }).isUnmounted) wrapper.unmount()
  }
}

/**
 * Vor und nach jeder Testdatei (`setup-dom.ts`): hängt Gebliebenes aus und vergisst die aktive Pinia. Ohne Isolation
 * teilen sich die Dateien eines Workers beides; ein Fall, dessen Frist abgelaufen ist, läuft weiter und kann noch nach
 * dem Aufräumen seiner Datei einhängen oder eine Pinia setzen (infrastructure/27). Sonst erbte das die nächste Datei.
 */
export function forgetApp(): void {
  unmountLeftovers()
  setActivePinia(undefined)
}
