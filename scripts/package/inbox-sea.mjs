// Nur für den Paketbau. Node 24 bleibt die Laufzeit des Projekts und der CI.
// Prüfsummen aus https://nodejs.org/dist/v26.15.0/SHASUMS256.txt
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const version = '26.15.0'
const target = process.platform + '-' + process.arch
const entries = new Map([
  ['win32-x64', '879421a4c4fc4c77a55c8e12ac1e1dadb3c4d4a52292d89d86a853468ba97f53'],
  ['darwin-arm64', '6de622de10ad1bd66a25d6d5d9cef09aafc9b9985a79e83dfa0d52f0c93be406'],
  ['linux-x64', 'a531f5c08156828506cb0db029ef0ed4c4411482a2961763bcb1408ff2dbc0c0']
])
const checksum = entries.get(target)
if (!checksum) throw new Error('Keine Inbox-Laufzeit für ' + target)
const windows = process.platform === 'win32'
const prefix = 'node-v' + version + '-' + (windows ? 'win-x64' : target)
const name = prefix + (windows ? '.zip' : '.tar.gz')
const staging = resolve('artifacts', 'inbox')
const binary = windows ? 'node.exe' : 'bin/node'
const runtime = join(staging, prefix, binary)
const main = join(staging, 'minimap-inbox.cjs')
const output = join(staging, windows ? 'minimap-inbox.exe' : 'minimap-inbox')
// Unter Windows das bsdtar aus System32: Das GNU-tar von Git Bash hielte `D:\…` für einen entfernten Rechner.
const tar = windows ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar'
const config = join(staging, 'sea.json')
const licenses = resolve('build', 'licenses')

async function prepareRuntime() {
  const archive = join(staging, name)
  const cached = existsSync(archive)
  const data = cached
    ? readFileSync(archive)
    : Buffer.from(
        await (
          await fetch('https://nodejs.org/dist/v' + version + '/' + name, { signal: AbortSignal.timeout(120000) })
        ).arrayBuffer()
      )
  if (createHash('sha256').update(data).digest('hex') !== checksum) throw new Error('Falsche Prüfsumme für ' + name)
  if (!cached) writeFileSync(archive, data, { flag: 'wx' })
  execFileSync(tar, ['-xf', archive, '-C', staging, prefix + '/' + binary, prefix + '/LICENSE'], {
    windowsHide: true
  })
  mkdirSync(licenses, { recursive: true })
  copyFileSync(join(staging, prefix, 'LICENSE'), join(licenses, 'Node-' + version + '.txt'))
}

mkdirSync(staging, { recursive: true })
await prepareRuntime()
writeFileSync(config, JSON.stringify({ main, output, disableExperimentalSEAWarning: true, execArgvExtension: 'none' }))
execFileSync(runtime, ['--build-sea', config], { windowsHide: true, stdio: 'inherit' })
if (process.platform === 'darwin') execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', output])
