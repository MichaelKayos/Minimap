/**
 * Ersatz des Ports `AppTray` (app-rahmen/78): merkt sich die Aktionen und jeden
 * gemeldeten Zustand. Mit `available: false` hat das System keinen Statusbereich.
 */
import type { AppTray, AppTrayActions, AppTrayState } from '@src/main/ports/app-tray'

export function fakeAppTray({ available = true }: { available?: boolean } = {}) {
  const fake = {
    /** Die Aktionen des zuletzt angelegten Symbols. */
    actions: undefined as AppTrayActions | undefined,
    created: 0,
    disposed: 0,
    states: [] as AppTrayState[],
    last: (): AppTrayState | undefined => fake.states.at(-1),
    port: ((actions) => {
      fake.created++
      if (!available) return undefined
      fake.actions = actions
      return {
        update: (state) => void fake.states.push(state),
        dispose: () => void fake.disposed++
      }
    }) satisfies AppTray
  }
  return fake
}

/** Was der E2E-Treiber vom Tray sieht (`host.tray`): die Aktionen und der zuletzt gemeldete Zustand. */
export interface ExposedAppTray {
  actions: AppTrayActions
  state: AppTrayState | undefined
}

/**
 * Ersatz des Ports für den E2E-Einstieg (app-rahmen/79): ein Tray, den der
 * Treiber über `globalThis.__minimapTray` bedient, statt ein Symbol des Systems
 * anzuklicken. Ohne ihn hat die E2E-App keinen Tray, und Schließen schließt.
 */
export function exposedAppTray(): AppTray {
  return (actions) => {
    const exposed: ExposedAppTray = { actions, state: undefined }
    ;(globalThis as { __minimapTray?: ExposedAppTray }).__minimapTray = exposed
    return {
      update: (state) => void (exposed.state = state),
      dispose: () => void delete (globalThis as { __minimapTray?: ExposedAppTray }).__minimapTray
    }
  }
}
