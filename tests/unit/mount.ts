/**
 * Mountet eine Komponente wie in der App: mit Pinia, Sprache (ADR 0005, kein
 * i18n-Plugin) und der Fake-API. Teleport und Transition sind gestubbt, damit
 * alles im Wrapper liegt und ohne Wartezeit erscheint.
 */
import { mount, type ComponentMountingOptions, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import type { Component } from 'vue'
import { setLanguage } from '../../src/renderer/src/composables/use-i18n'
import { providePluginSlots } from '../../src/renderer/src/plugins'
import type { Language } from '../../src/shared/i18n'
import { useFakeApi } from './api-module'
import { createFakeApi, type FakeApi, type FakeApiOverrides } from './fake-api'
import { mounted } from './mounted'

export { forgetApp, unmountLeftovers } from './mounted'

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

export function mountWithApp<C extends Component>(component: C, options: MountOptions<C> = {}): Mounted<C> {
  const api = useFakeApi(isFakeApi(options.api) ? options.api : createFakeApi(options.api))
  const pinia = options.pinia ?? createPinia()
  setActivePinia(pinia)
  setLanguage(options.language ?? 'de')
  // Die Beiträge der Erweiterungen wie im Setup der Umgebung (`EnvironmentView`, erweiterungen/05, 08).
  providePluginSlots()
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
