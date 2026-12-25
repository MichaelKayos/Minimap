/**
 * Die Wahl der rechten Seitenleiste je Umgebung (native-agent-sessions/53, D50): in
 * `right-sidebar.json` im Benutzerdatenordner, ein Eintrag je Pfad der Umgebung,
 * `{ version: 1, [Pfad]: Inhalt }`. Ein Fenster zeigt eine Umgebung; den Pfad nennt
 * die Route aus dem Fenster, nie die Oberfläche. Ob die Session oder Shell noch da
 * ist, entscheidet die Oberfläche beim Laden. Nicht im Eintrag von `layouts.json`:
 * Den ersetzen Vorlagen und benannte Ansichten als Ganzes.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { storedSidebarContent, type StoredSidebarContent } from '../../../shared/contract/stored-layout'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { writeFailure } from '../../ports/stored-content'

export function createRightSidebarStore(appData: AppData, log: Pick<Logger, 'error'>) {
  /** `null` ohne Eintrag und bei einem Eintrag, der sich nicht lesen lässt. */
  function remembered(environmentPath: AbsolutePath): StoredSidebarContent | null {
    const data = appData.read(APP_FILES.rightSidebar)
    if (!data.ok || !data.value || !Object.hasOwn(data.value, environmentPath)) return null
    const parsed = v.safeParse(storedSidebarContent, data.value[environmentPath])
    return parsed.success ? parsed.output : null
  }

  /** `null` vergisst die Wahl der Umgebung; die übrigen Einträge bleiben. */
  function remember(environmentPath: AbsolutePath, content: StoredSidebarContent | null): void {
    const written = appData.update(APP_FILES.rightSidebar, (current) => {
      const next: Record<string, unknown> = { ...asObject(current) }
      if (content) next[environmentPath] = content
      else delete next[environmentPath]
      return next
    })
    if (writeFailure(written) === 'io') log.error('right-sidebar.write', 'io')
  }

  return { remembered, remember }
}
