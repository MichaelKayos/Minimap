/** Die Vorgaben dieses Geräts für neue Chats: eingestellt unter „Gerät“, gelten sofort in jedem noch unberührten Eingabefeld. */
import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'
import { storedDefaults, storeDefaults, type StartDefaults } from '../defaults-store'

export interface Defaults {
  defaults: Readonly<Ref<StartDefaults>>
  change(part: StartDefaults): void
}
const key: InjectionKey<Defaults> = Symbol('start-defaults')

/** Einmal je Seite (`PhoneApp.vue`). */
export function provideStartDefaults(): Defaults {
  const defaults = ref(storedDefaults())
  function change(part: StartDefaults): void {
    defaults.value = { ...defaults.value, ...part }
    storeDefaults(defaults.value)
  }
  provide(key, { defaults, change })
  return { defaults, change }
}

export function useStartDefaults(): Defaults {
  const found = inject(key)
  if (!found) throw new Error('Keine Vorgaben: PhoneApp.vue stellt sie bereit.')
  return found
}
