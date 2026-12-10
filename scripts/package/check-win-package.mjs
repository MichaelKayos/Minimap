// Prüft nach `build:win`, dass die gepackte App den festgelegten Stand von
// node-pty enthält: dieselbe Version wie in package.json, das native Modul und
// das mitgelieferte ConPTY. Ohne ConPTY laufen Terminals mit dem eingebauten.
// Dazu das Addon für das Job-Objekt (terminal/25); ohne es enden Prozessbäume nicht ganz.
//
// `node scripts/package/check-win-package.mjs [Ordner der entpackten App]`
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fuseProblems } from '../lib/fuses.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const unpacked = resolve(process.argv[2] ?? join(root, 'dist', 'win-unpacked'))
const nodePty = join(unpacked, 'resources', 'app.asar.unpacked', 'node_modules', 'node-pty')
const prebuilds = join(nodePty, 'prebuilds', 'win32-x64')

const problems = []
const wanted = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['node-pty']
const packagedFile = join(nodePty, 'package.json')
const packaged = existsSync(packagedFile) ? JSON.parse(readFileSync(packagedFile, 'utf8')).version : undefined
if (packaged !== wanted)
  problems.push(`node-pty im Paket ist ${packaged ?? 'nicht vorhanden'}, package.json legt ${wanted} fest`)

for (const file of ['conpty.node', join('conpty', 'conpty.dll'), join('conpty', 'OpenConsole.exe')]) {
  if (!existsSync(join(prebuilds, file))) problems.push(`Im Paket fehlt ${file} in ${prebuilds}`)
}

const jobObject = join(unpacked, 'resources', 'job-object', 'job_object.node')
if (!existsSync(jobObject)) problems.push(`Im Paket fehlt das Addon für das Job-Objekt: ${jobObject}`)

// Electron-Fuses des Programms (technik/102).
const exe = join(unpacked, 'Minimap.exe')
if (existsSync(exe)) problems.push(...fuseProblems(exe))
else problems.push(`Im Paket fehlt ${exe}`)

if (problems.length) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
console.log(`Paket enthält node-pty ${packaged} mit conpty.node, conpty.dll und OpenConsole.exe, dazu job_object.node`)
