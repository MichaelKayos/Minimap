import type { MinimapApi } from '../../shared/claude-check'

declare global {
  interface Window {
    minimap: MinimapApi
  }
}
