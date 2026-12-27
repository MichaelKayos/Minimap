// Prüft nach `build:linux` das Paket (infrastructure/10), wie check-win-package.mjs
// unter Windows: dieselbe node-pty-Version wie in package.json, das native
// Modul für linux-x64 außerhalb des asar-Archivs, keine Binärdateien fremder
// Systeme, das ausführbare Programm samt Electron-Fuses (security/03), ripgrep
// außerhalb des asar-Archivs, das mit `--version` startet (suche/06), die Handyseite von Remote Control,
// die Lizenzen und das AppImage.
//
// `node scripts/package/check-linux-package.mjs [Ordner der entpackten App | Pfad zum AppImage]`
// Mit einem AppImage (release-workflow/02) prüft es dessen entpackten Inhalt;
// ein AppImage neben dem Ordner wird dann nicht verlangt.
import { accessSync, constants, existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { extractAppImage, isAppImage } from '../lib/appimage.mjs'
import { fuseProblems } from '../lib/fuses.mjs'
import {
  inboxPackageProblems,
  nodePtyVersionProblem,
  phonePageProblem,
  ripgrepProblem,
  ripgrepProgram,
  ripgrepRunProblem
} from '../lib/package-check.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const given = resolve(process.argv[2] ?? join(root, 'dist', 'linux-unpacked'))
const extracted = isAppImage(given) ? extractAppImage(given) : undefined
if (extracted && 'problem' in extracted) {
  console.error(extracted.problem)
  process.exit(1)
}
// Der entpackte Ordner geht auch, wenn die Prüfung scheitert.
if (extracted) process.once('exit', extracted.remove)
const unpacked = extracted?.root ?? given
const resources = join(unpacked, 'resources')
const nodePty = join(resources, 'app.asar.unpacked', 'node_modules', 'node-pty')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const problems = inboxPackageProblems(resources, 'minimap-inbox')
problems.push(...inboxPackageProblems(resources, 'minimap'))
const wanted = manifest.dependencies['node-pty']
const phonePage = phonePageProblem(resources)
if (phonePage) problems.push(phonePage)
const versionProblem = nodePtyVersionProblem(nodePty, wanted)
if (versionProblem) problems.push(versionProblem)

if (!existsSync(join(nodePty, 'prebuilds', 'linux-x64', 'pty.node')))
  problems.push(`Im Paket fehlt pty.node in ${join(nodePty, 'prebuilds', 'linux-x64')}`)
const prebuilds = existsSync(join(nodePty, 'prebuilds')) ? readdirSync(join(nodePty, 'prebuilds')) : []
const foreign = prebuilds.filter((name) => !name.startsWith('linux-'))
if (foreign.length) problems.push(`Im Paket liegen Binärdateien anderer Systeme: ${foreign.join(', ')}`)
const ripgrep =
  ripgrepProblem(resources, 'linux-x64') ?? ripgrepRunProblem(ripgrepProgram(resources, 'linux-x64'), 'linux-x64')
if (ripgrep) problems.push(ripgrep)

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

// Das AppImage liegt neben dem Ordner, benannt nach productName und Version; als Angabe muss es selbst ausführbar sein.
const appImage = extracted ? given : join(dirname(unpacked), `Minimap-${manifest.version}.AppImage`)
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
  `Paket enthält node-pty ${wanted} mit pty.node für linux-x64, lauffähiges ripgrep, ${manifest.name}, Lizenzen und ${extracted ? appImage : appImage.slice(root.length + 1)}`
)
