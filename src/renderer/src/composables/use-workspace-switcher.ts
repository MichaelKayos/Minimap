import { useKeys } from './use-keys'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'

/** Öffnet den Umschalter vor xterm. Die Tastatur kehrt zum Auslöser zurück. */
export function useWorkspaceSwitcherKey(): void {
  const ui = useWorkspaceSwitcherStore()
  useKeys(
    {
      'workspace-switcher': ({ target }) => {
        const origin = target instanceof HTMLElement ? target : undefined
        const overview = document.querySelector<HTMLElement>('[data-workspace-quick]')
        if (overview?.getClientRects().length) {
          ui.show(origin, 'end', overview)
          return
        }
        const sidebar = document.querySelector<HTMLElement>('[data-workspace-side]')
        const field = origin?.closest('[data-pane]')?.querySelector<HTMLElement>('header')
        ui.show(origin, 'start', sidebar?.getClientRects().length ? sidebar : (field ?? undefined))
      }
    },
    { capture: true }
  )
}
