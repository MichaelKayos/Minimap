// Prüft nach `build:win`, dass die gepackte App den festgelegten Stand von
// node-pty enthält: dieselbe Version wie in package.json, das native Modul und
// das mitgelieferte ConPTY. Ohne ConPTY laufen Terminals mit dem eingebauten.
// Dazu das Addon für das Job-Objekt (terminal/25); ohne es enden Prozessbäume nicht ganz.
// Dazu die Handyseite von Remote Control im asar-Archiv.
// Und ripgrep für die Textsuche außerhalb des asar-Archivs (suche/06), das dort mit `--version` startet.
//
// `node scripts/package/check-win-package.mjs [Ordner der entpackten App]`
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { updateFeedProblems } from '../lib/check-update-feed.mjs'
import { fuseProblems } from '../lib/fuses.mjs'
import {
  inboxPackageProblems,
  jobObjectProblem,
  nodePtyVersionProblem,
  phonePageProblem,
  ripgrepProblem,
  ripgrepProgram,
  ripgrepRunProblem
} from '../lib/package-check.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const unpacked = resolve(process.argv[2] ?? join(root, 'dist', 'win-unpacked'))
const nodePty = join(unpacked, 'resources', 'app.asar.unpacked', 'node_modules', 'node-pty')
const prebuilds = join(nodePty, 'prebuilds', 'win32-x64')

const problems = inboxPackageProblems(join(unpacked, 'resources'), 'minimap-inbox.exe')
problems.push(...inboxPackageProblems(join(unpacked, 'resources'), 'minimap.exe'))
const wanted = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['node-pty']
problems.push(...updateFeedProblems(join(unpacked, 'resources')))
const phonePage = phonePageProblem(join(unpacked, 'resources'))
if (phonePage) problems.push(phonePage)
const versionProblem = nodePtyVersionProblem(nodePty, wanted)
if (versionProblem) problems.push(versionProblem)

for (const file of ['conpty.node', join('conpty', 'conpty.dll'), join('conpty', 'OpenConsole.exe')]) {
  if (!existsSync(join(prebuilds, file))) problems.push(`Im Paket fehlt ${file} in ${prebuilds}`)
}

const koffi = join(
  unpacked,
  'resources',
  'app.asar.unpacked',
  'node_modules',
  '@koromix',
  'koffi-win32-x64',
  'win32_x64',
  'koffi.node'
)
if (!existsSync(koffi)) problems.push(`Im Paket fehlt ${koffi}`)

const jobObject = join(unpacked, 'resources', 'job-object', 'job_object.node')
const addon = join(root, 'native', 'job-object')
const expected =
  process.env.GITHUB_ACTIONS === 'true'
    ? join(addon, 'build', 'Release', 'job_object.node')
    : join(addon, 'prebuilds', 'win32-x64', 'job_object.node')
const addonProblem = jobObjectProblem(jobObject, expected)
if (addonProblem) problems.push(addonProblem)

const ripgrep =
  ripgrepProblem(join(unpacked, 'resources'), 'win32-x64') ??
  ripgrepRunProblem(ripgrepProgram(join(unpacked, 'resources'), 'win32-x64'), 'win32-x64')
if (ripgrep) problems.push(ripgrep)

// Electron-Fuses des Programms (security/03).
const exe = join(unpacked, 'Minimap.exe')
if (existsSync(exe)) problems.push(...fuseProblems(exe))
else problems.push(`Im Paket fehlt ${exe}`)

if (problems.length) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
console.log(
  `Paket enthält node-pty ${wanted} mit conpty.node, conpty.dll und OpenConsole.exe, dazu job_object.node und ein lauffähiges ripgrep`
)
