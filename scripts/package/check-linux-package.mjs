// Prüft nach `build:linux` das Paket (technik/44), wie check-win-package.mjs
// unter Windows: dieselbe node-pty-Version wie in package.json, das native
// Modul für linux-x64 außerhalb des asar-Archivs, keine Binärdateien fremder
// Systeme, das ausführbare Programm samt Electron-Fuses (technik/102), die Lizenzen und das AppImage.
//
// `node scripts/package/check-linux-package.mjs [Ordner der entpackten App]`
import { accessSync, constants, existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fuseProblems } from '../lib/fuses.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const unpacked = resolve(process.argv[2] ?? join(root, 'dist', 'linux-unpacked'))
const resources = join(unpacked, 'resources')
const nodePty = join(resources, 'app.asar.unpacked', 'node_modules', 'node-pty')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const problems = []
const wanted = manifest.dependencies['node-pty']
const packagedFile = join(nodePty, 'package.json')
const packaged = existsSync(packagedFile) ? JSON.parse(readFileSync(packagedFile, 'utf8')).version : undefined
if (packaged !== wanted)
  problems.push(`node-pty im Paket ist ${packaged ?? 'nicht vorhanden'}, package.json legt ${wanted} fest`)

if (!existsSync(join(nodePty, 'prebuilds', 'linux-x64', 'pty.node')))
  problems.push(`Im Paket fehlt pty.node in ${join(nodePty, 'prebuilds', 'linux-x64')}`)
const prebuilds = existsSync(join(nodePty, 'prebuilds')) ? readdirSync(join(nodePty, 'prebuilds')) : []
const foreign = prebuilds.filter((name) => !name.startsWith('linux-'))
if (foreign.length) problems.push(`Im Paket liegen Binärdateien anderer Systeme: ${foreign.join(', ')}`)

// Der Name des Programms kommt aus package.json (`name`), nicht aus productName.
const program = join(unpacked, manifest.name)
try {
  accessSync(program, constants.X_OK)
} catch {
  problems.push(`${program} fehlt oder ist nicht ausführbar`)
}
if (existsSync(program)) problems.push(...fuseProblems(program))
if (!existsSync(join(resources, 'app.asar'))) problems.push(`Im Paket fehlt ${join(resources, 'app.asar')}`)
for (const file of ['THIRD-PARTY-LICENSES.txt', 'CascadiaMono-OFL.txt']) {
  if (!existsSync(join(resources, 'licenses', file))) problems.push(`Im Paket fehlt licenses/${file}`)
}

// Das AppImage liegt neben dem Ordner, benannt nach productName und Version.
const appImage = join(dirname(unpacked), `Minimap-${manifest.version}.AppImage`)
try {
  accessSync(appImage, constants.X_OK)
} catch {
  problems.push(`${appImage} fehlt oder ist nicht ausführbar`)
}

if (problems.length) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
console.log(
  `Paket enthält node-pty ${packaged} mit pty.node für linux-x64, ${manifest.name}, Lizenzen und ${appImage.slice(root.length + 1)}`
)
