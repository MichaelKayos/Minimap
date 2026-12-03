import type { MinimapApi } from '../../shared/api'

declare global {
  /** Nur im E2E-Build wahr. */
  const __MINIMAP_E2E__: boolean

  interface Window {
    minimap: MinimapApi
  }
}
