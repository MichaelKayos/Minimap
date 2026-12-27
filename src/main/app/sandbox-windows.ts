/** Die Fenster einer Sandbox schließen, bevor sie umzieht (sandbox-projekt/09) oder gelöscht wird (sandbox-projekt/08). */
import type { WindowRegistry } from '../ports/window-registry'
import type { Inside } from '../sandbox'
import type { AppWindows } from '../windows'

/** So lange darf ein Fenster nach der Zustimmung brauchen, bis es zu ist. */
const CLOSE_LIMIT_MS = 10_000
const CLOSE_POLL_MS = 50

/**
 * Schließt die Umgebungs-Fenster darin. Ist sonst keines zu sehen, kommt zuerst die Startseite: Sie zeigt den Umzug,
 * und mit dem letzten Fenster endete sonst die App. Mit `showStart` kommt sie immer.
 */
export async function closeWindowsIn(
  windows: Pick<AppWindows, 'showStartWindow'> & {
    registry: Pick<WindowRegistry, 'pages' | 'pageShown' | 'environmentPages' | 'closePage'>
  },
  inside: Inside,
  transition: symbol,
  { limitMs = CLOSE_LIMIT_MS, showStart = false }: { limitMs?: number; showStart?: boolean } = {}
): Promise<boolean> {
  const { registry } = windows
  const open = () => registry.environmentPages().filter(({ environment }) => inside(environment.path))
  const closing = new Set(open().map(({ page }) => page.pageId))
  const othersShown = registry.pages().some(({ pageId }) => !closing.has(pageId) && registry.pageShown(pageId))
  if (showStart || !othersShown) windows.showStartWindow()
  for (const pageId of closing) registry.closePage(pageId, { transition })
  const end = Date.now() + limitMs
  while (open().length > 0) {
    if (Date.now() >= end) return false
    await new Promise((resolve) => setTimeout(resolve, CLOSE_POLL_MS))
  }
  return true
}
