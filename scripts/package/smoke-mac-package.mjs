// Startet nur das gebaute Bündel und installiert nichts (infrastructure/11).
// node scripts/package/smoke-mac-package.mjs [--break-terminal] [Pfad zu Minimap.app]
// --break-terminal lässt das nachgebaute claude attach sofort scheitern.
import { join, resolve } from 'node:path'
import { macProgramPath } from '../lib/package-check.mjs'
import { runUnixSmoke } from '../lib/unix-smoke.mjs'

const args = process.argv.slice(2)
const bundle =
  args.find((arg) => !arg.startsWith('--')) ?? join(import.meta.dirname, '../../dist/mac-arm64/Minimap.app')
await runUnixSmoke(macProgramPath(resolve(bundle)), args.includes('--break-terminal'), 'darwin')
