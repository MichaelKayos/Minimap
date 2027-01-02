// Prüft die App für Apple Silicon nach build:mac (infrastructure/11 und security/08), dazu
// ripgrep außerhalb des asar-Archivs, das auf einem Mac mit `--version` startet (suche/06), und
// die Handyseite von Remote Control im Archiv.
// node scripts/package/check-mac-package.mjs [Pfad zu Minimap.app]
import { accessSync, constants, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { updateFeedProblems } from '../lib/check-update-feed.mjs'
import { fuseProblems } from '../lib/fuses.mjs'
import {
  inboxPackageProblems,
  macProgramPath,
  nodePtyVersionProblem,
  phonePageProblem,
  ripgrepProgram,
  ripgrepRunProblem
} from '../lib/package-check.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const app = resolve(process.argv[2] ?? join(root, 'dist', 'mac-arm64', 'Minimap.app'))
const program = macProgramPath(app)
const resources = join(app, 'Contents', 'Resources')
const nodePty = join(resources, 'app.asar.unpacked', 'node_modules', 'node-pty')
const prebuilds = join(nodePty, 'prebuilds')
const native = join(prebuilds, 'darwin-arm64')
const wanted = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['node-pty']
const problems = []

function requireFile(path, executable = false) {
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
    problems.push(`Im Paket fehlt ${path}`)
    return
  }
  if (!executable) return
  try {
    accessSync(path, constants.X_OK)
  } catch {
    problems.push(`${path} ist nicht ausführbar`)
  }
}

requireFile(
  join(resources, 'app.asar.unpacked', 'node_modules', '@koromix', 'koffi-darwin-arm64', 'darwin_arm64', 'koffi.node')
)
requireFile(program, true)
if (existsSync(program)) problems.push(...fuseProblems(program))
requireFile(join(resources, 'app.asar'))
for (const name of ['THIRD-PARTY-LICENSES.txt', 'CascadiaMono-OFL.txt']) requireFile(join(resources, 'licenses', name))

problems.push(...updateFeedProblems(resources))
const phonePage = phonePageProblem(resources)
if (phonePage) problems.push(phonePage)
const versionProblem = nodePtyVersionProblem(nodePty, wanted)
if (versionProblem) problems.push(versionProblem)
requireFile(join(native, 'pty.node'))
requireFile(join(native, 'spawn-helper'), true)
const ripgrep = ripgrepProgram(resources, 'darwin-arm64')
requireFile(ripgrep, true)
const ripgrepRun = ripgrepRunProblem(ripgrep, 'darwin-arm64')
if (ripgrepRun) problems.push(ripgrepRun)
if (existsSync(prebuilds)) {
  const foreign = readdirSync(prebuilds).filter((name) => name !== 'darwin-arm64')
  if (foreign.length) problems.push(`Fremde Binärdateien im Paket: ${foreign.join(', ')}`)
}

problems.push(...inboxPackageProblems(resources, 'minimap-inbox'))
problems.push(...inboxPackageProblems(resources, 'minimap'))
if (problems.length) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
console.log(
  `${program} enthält die vorgesehenen Fuses, app.asar, Lizenzen, node-pty ${wanted} für darwin-arm64 und ein lauffähiges ripgrep.`
)
