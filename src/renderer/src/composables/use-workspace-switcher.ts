import { useKeys } from './use-keys'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'

/**
 * Öffnet den Umschalter am Auslöser `target`: an der Seitenleiste, sonst am Feld. Auch aus der Suche (suche/02), dann mit dem Element,
 * das den Fokus zurückbekam.
 */
export function showWorkspaceSwitcher(
  ui: ReturnType<typeof useWorkspaceSwitcherStore>,
  target: EventTarget | null
): void {
  const origin = target instanceof HTMLElement ? target : undefined
  const sidebar = document.querySelector<HTMLElement>('[data-workspace-side]')
  const field = origin?.closest('[data-pane]')?.querySelector<HTMLElement>('header')
  ui.show(origin, 'start', sidebar?.getClientRects().length ? sidebar : (field ?? undefined))
}

/** Öffnet den Umschalter vor xterm. Die Tastatur kehrt zum Auslöser zurück. */
export function useWorkspaceSwitcherKey(): void {
  const ui = useWorkspaceSwitcherStore()
  useKeys({ 'workspace-switcher': ({ target }) => showWorkspaceSwitcher(ui, target) }, { capture: true })
}
