import type { MinimapApi } from '../../shared/contract'

declare global {
  /** Nur im E2E-Build wahr. */
  const __MINIMAP_E2E__: boolean

  /** Nur auf der Handyseite gesetzt (vite.config.phone.ts). */
  interface ImportMetaEnv {
    readonly MINIMAP_VERSION?: string
  }

  interface Window {
    minimap: MinimapApi
  }
}
