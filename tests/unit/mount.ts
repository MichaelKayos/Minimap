/**
 * Mountet eine Komponente wie in der App: mit Pinia, Sprache (ADR 0005, kein
 * i18n-Plugin) und der Fake-API. Teleport und Transition sind gestubbt, damit
 * alles im Wrapper liegt und ohne Wartezeit erscheint.
 */
import { mount, type ComponentMountingOptions, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import type { Component } from 'vue'
import { setLanguage } from '../../src/renderer/src/composables/use-i18n'
import type { Language } from '../../src/shared/i18n'
import { useFakeApi } from './api-module'
import { createFakeApi, type FakeApi, type FakeApiOverrides } from './fake-api'

export interface MountOptions<C extends Component> {
  props?: ComponentMountingOptions<C>['props']
  slots?: ComponentMountingOptions<C>['slots']
  /** Fertige Fake-API oder Vorgaben für eine neue. */
  api?: FakeApi | FakeApiOverrides
  language?: Language
  pinia?: Pinia
  /** Weitere Stubs, etwa für xterm, Vue Flow oder Shiki. */
  stubs?: Record<string, Component | boolean>
  /** In `document.body` einhängen, etwa für Fokus und `<dialog>`. */
  attach?: boolean
}

export interface Mounted<C extends Component> {
  wrapper: VueWrapper<InstanceType<C extends new (...args: never[]) => unknown ? C : never>>
  api: FakeApi
  pinia: Pinia
}

function isFakeApi(value: MountOptions<Component>['api']): value is FakeApi {
  return value !== undefined && typeof (value as Partial<FakeApi>).emit === 'function'
}

const leftovers = Symbol.for('minimap.tests.mounted')

export function mountWithApp<C extends Component>(component: C, options: MountOptions<C> = {}): Mounted<C> {
  const api = useFakeApi(isFakeApi(options.api) ? options.api : createFakeApi(options.api))
  const pinia = options.pinia ?? createPinia()
  setActivePinia(pinia)
  setLanguage(options.language ?? 'de')
  const wrapper = mount(
    component as Component,
    {
      props: options.props,
      slots: options.slots,
      attachTo: options.attach ? document.body : undefined,
      global: {
        plugins: [pinia],
        stubs: { teleport: true, transition: false, ...options.stubs }
      }
    } as ComponentMountingOptions<Component>
  )
  mounted.push(wrapper)
  return { wrapper: wrapper as Mounted<C>['wrapper'], api, pinia }
}

// Auf `globalThis`, nicht im Modul: Eine Datei mit `vi.mock` bekommt frische Module (`mocks-modules.ts`) und damit ein
// neues Exemplar dieser Datei; ihr Aufräumen muss auch finden, was das alte Exemplar eingehängt hat.
const mounted: VueWrapper[] = ((globalThis as Record<symbol, VueWrapper[] | undefined>)[leftovers] ??= [])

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
