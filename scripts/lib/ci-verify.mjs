// Prüft im Workflow, was Nutzer bekommen (release-workflow/02, Entscheidung 6):
// das abgelegte Paket, nicht den Ordner in dist/. Windows steht in ci-verify-win.mjs.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { packageScript, step } from './ci-steps.mjs'
import { verifyWindows } from './ci-verify-win.mjs'

/** macOS: entpacken wie nach dem Herunterladen, nur ohne Download-Markierung (Gatekeeper prüft man von Hand). */
function verifyMac(zip) {
  const dir = mkdtempSync(join(tmpdir(), 'minimap-zip-'))
  // Ein scheiternder Schritt endet mit process.exit; aufgeräumt wird trotzdem.
  process.once('exit', () => rmSync(dir, { recursive: true, force: true }))
  step('Zip entpacken (ditto, ohne Download-Markierung)', '/usr/bin/ditto', ['-x', '-k', zip, dir])
  const app = join(dir, 'Minimap.app')
  packageScript('Entpackte App prüfen', 'check-mac-package.mjs', [app])
  packageScript('Entpackte App starten', 'smoke-mac-package.mjs', [app])
}

/** Linux: Prüfen am entpackten Inhalt, Starten über das AppImage selbst. */
function verifyLinux(appImage) {
  packageScript('AppImage prüfen', 'check-linux-package.mjs', [appImage])
  packageScript('AppImage starten', 'smoke-linux-package.mjs', [appImage])
}

export const verifyPackage = { win32: verifyWindows, darwin: verifyMac, linux: verifyLinux }
