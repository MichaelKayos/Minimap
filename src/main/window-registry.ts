/**
 * Das Fenster-Register (Port `ports/window-registry.ts`), das `app/compose.ts`
 * einmal setzt, wie `system-host.ts`. Wer Seiten braucht, holt sie hier und
 * nicht aus `windows.ts`; so lädt er kein Electron (technik/118).
 */
import type { WindowRegistry } from './ports/window-registry'

let provided: WindowRegistry | undefined

export function provideWindowRegistry(registry: WindowRegistry): void {
  provided = registry
}

export function windowRegistry(): WindowRegistry {
  if (!provided) throw new Error('provideWindowRegistry fehlt.')
  return provided
}
