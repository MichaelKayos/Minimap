// Ersetzt /Applications/Minimap.app durch den frisch gebauten Stand.
import { execFileSync } from 'node:child_process'
import { existsSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const built = resolve(import.meta.dirname, '../../dist/mac-arm64/Minimap.app')
const target = join('/Applications', 'Minimap.app')
const staging = `${target}.neu`

if (!existsSync(built)) throw new Error(`Gebaute App fehlt: ${built}`)

// Erst vollständig danebenlegen: Scheitert das Kopieren, bleibt die alte App erhalten.
// ditto behält die Verknüpfungen und die Signatur im App-Paket.
rmSync(staging, { recursive: true, force: true })
execFileSync('ditto', [built, staging])
rmSync(target, { recursive: true, force: true })
renameSync(staging, target)

console.log(`Installiert: ${target}`)
