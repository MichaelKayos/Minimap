import { dirname, join, sep } from 'node:path'

/**
 * Das ConPTY, das node-pty mitbringt (`conpty.dll` und `OpenConsole.exe`).
 * node-pty lädt es neben `conpty.node` aus den prebuilds und fällt nicht von
 * selbst auf das eingebaute zurück, wenn es fehlt.
 */
export function bundledConptyDll(nodePtyPackageJson: string, arch: string): string {
  // Aus dem asar-Archiv heraus startet nichts: node-pty liegt entpackt daneben.
  const directory = dirname(nodePtyPackageJson).replace(`${sep}app.asar${sep}`, `${sep}app.asar.unpacked${sep}`)
  return join(directory, 'prebuilds', `win32-${arch}`, 'conpty', 'conpty.dll')
}
