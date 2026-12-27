/**
 * Dialoge und Shell für den E2E-Build (architecture/47): zuerst die echten aus
 * `adapters/electron`, bis der Treiber (`tests/e2e/support/driver.mjs`,
 * `host.mockDialog`, `host.mockShell`) eine Methode des Ports ersetzt. Dafür
 * liegen die Ports unter `globalThis.__minimapHost`. Die Zwischenablage bleibt
 * die des Systems: Fälle kopieren auch über die Menürollen von Electron.
 */
import { electronClipboard } from '../../src/main/adapters/electron/clipboard'
import { electronDialog } from '../../src/main/adapters/electron/dialog'
import { electronShell } from '../../src/main/adapters/electron/shell'
import type { Logger } from '../../src/main/ports/logger'
import type { EnvironmentFiles } from '../../src/main/ports/environment-files'
import { windowOfPage } from '../../src/main/adapters/electron/windows'
import type { SystemHost } from '../../src/main/host/system-host'

export function replaceableSystemHost(log: Logger, files?: EnvironmentFiles): SystemHost {
  const host: SystemHost = {
    dialog: { ...electronDialog(windowOfPage) },
    shell: { ...electronShell },
    clipboard: electronClipboard(log)
  }
  ;(globalThis as { __minimapHost?: SystemHost & { files?: EnvironmentFiles } }).__minimapHost = files
    ? { ...host, files }
    : host
  return host
}
