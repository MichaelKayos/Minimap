// Sagt, wo das Programm des gebauten Pakets liegt (technik/184). Rein, damit ein Test es ohne Paket prüft.
import { join } from 'node:path'

/** Das ausführbare Programm in der entpackten macOS-App (`Minimap.app`). */
export function macProgramPath(app, productName = 'Minimap') {
  return join(app, 'Contents', 'MacOS', productName)
}
