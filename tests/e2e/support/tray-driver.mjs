// Teil des Treibers (`driver.mjs`) für den Tray der App (app-rahmen/79).
/**
 * Der Tray der App, nur nach `restartApp({ env: { MINIMAP_E2E_TRAY: '1' } })`: Der
 * E2E-Einstieg setzt dann den Ersatz `exposedAppTray` ein (`tests/fakes/app-tray.ts`),
 * der Aktionen und Zustand unter `globalThis.__minimapTray` ablegt, statt ein
 * Symbol des Systems anzulegen.
 *
 * @param {(fn: (electron: typeof import('electron'), arg: any) => unknown, arg?: unknown) => Promise<any>} main
 *   führt `fn` im Hauptprozess aus (`driver.mjs`)
 * @returns {import('./host.d.ts').Host['tray']}
 */
export function trayDriver(main) {
  return {
    state: () => main(() => globalThis.__minimapTray?.state),
    show: (folder) =>
      main((_electron, folder) => {
        const tray = globalThis.__minimapTray
        const found = tray?.state?.folders.find(({ name }) => name === folder)
        if (!found) throw new Error(`Kein „Zeigen“ für ${folder} im Tray.`)
        tray.actions.show(found.page)
      }, folder),
    showLast: () => main(() => globalThis.__minimapTray?.actions.showLast()),
    quit: () => main(() => globalThis.__minimapTray?.actions.quit())
  }
}
