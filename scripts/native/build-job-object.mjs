// Baut das Addon für das Job-Objekt je Terminal (terminal/25, ADR 0018) und legt
// es als Prebuild nach native/job-object/prebuilds/win32-x64/. Nur unter Windows
// mit den Build Tools von Visual Studio. Das Addon nutzt nur Node-API: Dieselbe
// Datei läuft unter Node und Electron, ohne Bau gegen die Header von Electron.
//
// `npm run native:job-object`
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

if (process.platform !== 'win32') {
  console.error('Das Job-Objekt gibt es nur unter Windows.')
  process.exit(1)
}
const root = resolve(import.meta.dirname, '..', '..')
const addon = join(root, 'native', 'job-object')
const gyp = join(root, 'node_modules', 'node-gyp', 'bin', 'node-gyp.js')
execFileSync(process.execPath, [gyp, 'rebuild', '--arch=x64'], { cwd: addon, stdio: 'inherit' })
const target = join(addon, 'prebuilds', 'win32-x64')
mkdirSync(target, { recursive: true })
copyFileSync(join(addon, 'build', 'Release', 'job_object.node'), join(target, 'job_object.node'))
console.log(`Prebuild in ${target}`)
