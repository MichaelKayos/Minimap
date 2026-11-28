import type { MinimapApi } from '../../shared/api'

declare global {
  interface Window {
    minimap: MinimapApi
  }
}
