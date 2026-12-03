// Prüft nach `build:win`, dass die gepackte App das mitgelieferte ConPTY
// enthält. Ohne die Dateien laufen Terminals mit dem in Windows eingebauten.
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const conpty = join(
  import.meta.dirname, '..', 'dist', 'win-unpacked', 'resources', 'app.asar.unpacked',
  'node_modules', 'node-pty', 'prebuilds', 'win32-x64', 'conpty'
)
const missing = ['conpty.dll', 'OpenConsole.exe'].filter((file) => !existsSync(join(conpty, file)))
if (missing.length) {
  console.error(`Im Paket fehlt das mitgelieferte ConPTY: ${missing.join(', ')} in ${conpty}`)
  process.exit(1)
}
console.log('Mitgeliefertes ConPTY im Paket: conpty.dll und OpenConsole.exe')
