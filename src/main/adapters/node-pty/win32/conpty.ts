import { dirname, join, sep } from 'node:path'

/**
 * Das ConPTY, das node-pty mitbringt (`conpty.dll` und `OpenConsole.exe`).
 * node-pty lädt es neben `conpty.node` aus den prebuilds und fällt nicht von
 * selbst auf das eingebaute zurück, wenn es fehlt.
 */
export function bundledConpty(nodePtyPackageJson: string, arch: string): { dll: string; console: string } {
  // Aus dem asar-Archiv heraus startet nichts: node-pty liegt entpackt daneben.
  const directory = dirname(nodePtyPackageJson).replace(`${sep}app.asar${sep}`, `${sep}app.asar.unpacked${sep}`)
  const conpty = join(directory, 'prebuilds', `win32-${arch}`, 'conpty')
  return { dll: join(conpty, 'conpty.dll'), console: join(conpty, 'OpenConsole.exe') }
}
