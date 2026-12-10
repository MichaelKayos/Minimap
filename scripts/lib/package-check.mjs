// Sagt, wo das Programm des gebauten Pakets liegt (technik/184). Rein, damit ein Test es ohne Paket prüft.
import { posix } from 'node:path'

/** Das ausführbare Programm in der entpackten macOS-App (`Minimap.app`); Pfad nach macOS-Regeln, auch wenn der Test anderswo läuft. */
export function macProgramPath(app, productName = 'Minimap') {
  return posix.join(app, 'Contents', 'MacOS', productName)
}
