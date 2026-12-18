// Lokale Paketprobe. Es werden nur die Dateien in einem neuen Testordner beschrieben.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { cpSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

assert.equal(process.platform, 'win32')
const deps = createRequire(resolve(process.argv[2] || '.', 'package.json'))
const { createPackage } = await import(pathToFileURL(deps.resolve('@electron/asar')))
const dist = dirname(deps('electron'))
const base = realpathSync(tmpdir())
const root = mkdtempSync(join(base, 'minimap-sqlite-probe-'))
const pkg = join(root, 'package')
const src = join(root, 'app')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
delete env.NODE_OPTIONS
const report = {}

async function run(phase) {
  const marker = join(root, phase + '.json')
  const args = ['--user-data-dir=' + join(root, 'profile'), '--probe=' + phase]
  const child = spawn(join(pkg, 'RegistryProbe.exe'), args, {
    windowsHide: true, cwd: root, env: { ...env, SQLITE_PROBE_DIR: root }, stdio: 'ignore'
  })
  const timer = setTimeout(() => child.kill('SIGKILL'), 90000)
  let stopped = false
  const watch = phase === 'interrupt' && setInterval(() => {
    if (existsSync(marker) && !stopped) stopped = child.kill('SIGKILL')
  }, 50)
  try {
    const code = await new Promise((ok, fail) => child.once('error', fail).once('exit', ok))
    assert.ok(existsSync(marker), phase + ' ohne Ergebnis. Exit ' + code)
    report[phase] = JSON.parse(readFileSync(marker, 'utf8'))
    assert.ok(!report[phase].error, JSON.stringify(report[phase]))
    if (phase === 'interrupt') assert.ok(stopped && code !== 0)
    else assert.equal(code, 0)
  } finally {
    if (watch) clearInterval(watch)
    clearTimeout(timer)
  }
}

try {
  mkdirSync(src)
  cpSync(dist, pkg, { recursive: true, filter: file => basename(file) !== 'default_app.asar' })
  renameSync(join(pkg, 'electron.exe'), join(pkg, 'RegistryProbe.exe'))
  writeFileSync(join(src, 'package.json'), JSON.stringify({ name: 'minimap-registry-probe', version: '1.0.0', main: 'main.cjs' }))
  for (const file of ['main.cjs', 'storage.cjs']) copyFileSync(join(import.meta.dirname, file), join(src, file))
  await createPackage(src, join(pkg, 'resources', 'app.asar'))
  for (const phase of ['seed', 'interrupt', 'recover']) await run(phase)
  console.log(JSON.stringify(report, null, 2))
} finally {
  const actual = realpathSync(root)
  assert.ok(actual === root && dirname(actual) === base && basename(actual).startsWith('minimap-sqlite-probe-'))
  // Unter Windows geben Hilfsprozesse das Paket erst kurz nach dem Hauptprozess frei.
  await sleep(2000)
  await rm(actual, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
}
