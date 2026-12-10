// Wählt, welches Skript das gebaute Paket eines Systems prüft und wo dessen
// Programm liegt (technik/184). Rein, damit ein Test es ohne Paket prüft.
import { join } from 'node:path'

/** Das Prüfskript je Plattform (process.platform); undefined, wo es keines gibt. */
export function packageCheckScript(platform) {
  return { win32: 'check-win-package.mjs', linux: 'check-linux-package.mjs', darwin: 'check-mac-package.mjs' }[platform]
}

/** Das ausführbare Programm in der entpackten macOS-App (`Minimap.app`). */
export function macProgramPath(app, productName = 'Minimap') {
  return join(app, 'Contents', 'MacOS', productName)
}
