/** Die Renderer-Teile als Satz nach `id`, wie `rendererPlugins` nach erweiterungen/19. */
import { nutzerRenderer } from './nutzer'
import { probeRenderer } from './probe'
import { verflochtenRenderer } from './verflochten'

export const rendererPlugins = {
  probe: probeRenderer,
  'verflochten': verflochtenRenderer,
  nutzer: nutzerRenderer
} as const
