// Bündel und Einzelprogramm (Node SEA) für die eigenständigen Programme `minimap-inbox` und `minimap`
// (agenten-zugriff/16): ein Rolldown-Bündel ohne Electron-Worker und ein Programm aus Node 26.15.0.
// Nur für den Paketbau. Node 24 bleibt die Laufzeit des Projekts und der CI.
// Prüfsummen aus https://nodejs.org/dist/v26.15.0/SHASUMS256.txt
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { rolldown } from 'rolldown'

const version = '26.15.0'
const target = process.platform + '-' + process.arch
const entries = new Map([
  ['win32-x64', '879421a4c4fc4c77a55c8e12ac1e1dadb3c4d4a52292d89d86a853468ba97f53'],
  ['darwin-arm64', '6de622de10ad1bd66a25d6d5d9cef09aafc9b9985a79e83dfa0d52f0c93be406'],
  ['linux-x64', 'a531f5c08156828506cb0db029ef0ed4c4411482a2961763bcb1408ff2dbc0c0']
])
const windows = process.platform === 'win32'
const prefix = 'node-v' + version + '-' + (windows ? 'win-x64' : target)
const name = prefix + (windows ? '.zip' : '.tar.gz')
// Das Node-Archiv liegt einmal unter artifacts/inbox; beide Programme nehmen dasselbe.
const runtimeFolder = resolve('artifacts', 'inbox')
const binary = windows ? 'node.exe' : 'bin/node'
// Unter Windows das bsdtar aus System32: Das GNU-tar von Git Bash hielte `D:\…` für einen entfernten Rechner.
const tar = windows ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar'
const licenses = resolve('build', 'licenses')

/** Bündelt `input` mit allen JavaScript-Abhängigkeiten zu einer CommonJS-Datei `output`. */
export async function bundleProgram(input, output) {
  mkdirSync(dirname(output), { recursive: true })
  const bundle = await rolldown({
    input,
    platform: 'node',
    plugins: [
      {
        name: 'ohne-electron-worker',
        resolveId(source) {
          return source.endsWith('?modulePath') ? '\0kein-worker' : null
        },
        load(id) {
          return id === '\0kein-worker' ? 'export default undefined' : null
        }
      }
    ]
  })
  try {
    await bundle.write({ file: output, format: 'cjs', codeSplitting: false })
  } finally {
    await bundle.close()
  }
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
  return Buffer.from(await response.arrayBuffer())
}

/** Legt das Archiv der Laufzeit ab, wenn es noch fehlt (von nodejs.org), und prüft seine Prüfsumme. */
async function ensureArchive(archive, checksum) {
  const cached = existsSync(archive)
  const data = cached ? readFileSync(archive) : await download('https://nodejs.org/dist/v' + version + '/' + name)
  if (createHash('sha256').update(data).digest('hex') !== checksum) throw new Error('Falsche Prüfsumme für ' + name)
  if (!cached) writeFileSync(archive, data, { flag: 'wx' })
}

async function prepareRuntime() {
  const checksum = entries.get(target)
  if (!checksum) throw new Error('Keine Laufzeit für ' + target)
  mkdirSync(runtimeFolder, { recursive: true })
  const archive = join(runtimeFolder, name)
  await ensureArchive(archive, checksum)
  execFileSync(tar, ['-xf', archive, '-C', runtimeFolder, prefix + '/' + binary, prefix + '/LICENSE'], {
    windowsHide: true
  })
  mkdirSync(licenses, { recursive: true })
  copyFileSync(join(runtimeFolder, prefix, 'LICENSE'), join(licenses, 'Node-' + version + '.txt'))
  return join(runtimeFolder, prefix, binary)
}

/**
 * Baut aus dem Bündel `main` im Ordner `staging` das Programm `program` (unter Windows mit `.exe`); unter macOS
 * ad-hoc signiert.
 */
export async function buildSea({ staging, main, program }) {
  mkdirSync(staging, { recursive: true })
  const runtime = await prepareRuntime()
  const output = join(staging, windows ? program + '.exe' : program)
  const config = join(staging, 'sea.json')
  writeFileSync(
    config,
    JSON.stringify({ main, output, disableExperimentalSEAWarning: true, execArgvExtension: 'none' })
  )
  execFileSync(runtime, ['--build-sea', config], { windowsHide: true, stdio: 'inherit' })
  if (process.platform === 'darwin') execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', output])
  return output
}
