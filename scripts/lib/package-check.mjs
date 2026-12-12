// Sagt, wo das Programm des gebauten Pakets liegt (technik/184), und prüft den Stand von node-pty darin.
// Rein bis auf das Lesen der Dateien, damit ein Test es ohne Paket prüft.
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

/** Das ausführbare Programm in der entpackten macOS-App (`Minimap.app`); Pfad nach macOS-Regeln, auch wenn der Test anderswo läuft. */
export function macProgramPath(app, productName = 'Minimap') {
  return posix.join(app, 'Contents', 'MacOS', productName)
}

/**
 * Der Fehler, wenn node-pty im Paket (Ordner `nodePty`) nicht die Version aus
 * package.json hat (`wanted`); sonst `undefined`.
 */
export function nodePtyVersionProblem(nodePty, wanted) {
  const packagedFile = join(nodePty, 'package.json')
  const packaged = existsSync(packagedFile) ? JSON.parse(readFileSync(packagedFile, 'utf8')).version : undefined
  if (packaged === wanted) return undefined
  return `node-pty im Paket ist ${packaged ?? 'nicht vorhanden'}, package.json legt ${wanted} fest`
}
