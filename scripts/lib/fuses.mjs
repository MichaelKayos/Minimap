// Liest die Electron-Fuses aus einem gebauten Programm und vergleicht sie mit
// den Werten aus electron-builder.yml (technik/102). `@electron/fuses` kommt
// über electron-builder ins Projekt und ist keine eigene Abhängigkeit.
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..', '..')
const bin = join(root, 'node_modules', '@electron', 'fuses', 'dist', 'bin.js')

/** Die Fuses, die das Paket setzen muss, wie sie `electron-fuses read` ausgibt. */
const WANTED_FUSES = {
  RunAsNode: 'Disabled',
  EnableNodeOptionsEnvironmentVariable: 'Disabled',
  EnableNodeCliInspectArguments: 'Disabled',
  EnableEmbeddedAsarIntegrityValidation: 'Enabled',
  OnlyLoadAppFromAsar: 'Enabled',
  // Die Oberfläche lädt über app:// (technik/181).
  GrantFileProtocolExtraPrivileges: 'Disabled'
}

/** Meldungen zu allen Fuses von `program`, die nicht stimmen; leer, wenn alles passt. */
export function fuseProblems(program) {
  // Ohne ELECTRON_RUN_AS_NODE: Das Werkzeug läuft in diesem Node, nicht im Paket.
  const read = spawnSync(process.execPath, [bin, 'read', '--app', program], { encoding: 'utf8' })
  if (read.status !== 0)
    return [`Die Fuses von ${program} ließen sich nicht lesen: ${(read.stderr || read.stdout).trim()}`]
  return fuseMismatches(read.stdout)
}

/** Meldungen zu allen Fuses, die in der Ausgabe von `electron-fuses read` nicht stimmen. */
export function fuseMismatches(output) {
  const found = new Map()
  for (const line of output.split('\n')) {
    const match = /^\s*(\w+) is (\w+)\s*$/.exec(line)
    if (match) found.set(match[1], match[2])
  }
  return Object.entries(WANTED_FUSES)
    .filter(([name, value]) => found.get(name) !== value)
    .map(([name, value]) => `Fuse ${name} ist ${found.get(name) ?? 'nicht lesbar'}, soll ${value} sein`)
}
