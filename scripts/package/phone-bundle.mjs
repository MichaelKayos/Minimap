// Baut die Handyseite von Remote Control (vite.config.phone.ts) in die genannten Ordner, ohne Angabe nach out/phone.
// Läuft nach electron-vite (`build`, `build:e2e`) und vor dem Dev-Lauf (`dev`, scripts/dev/live.mjs).
//
// `node scripts/package/phone-bundle.mjs [<Ordner> …]`
import { cpSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '..', '..')
const [first = 'out/phone', ...copies] = process.argv.slice(2)
const outDir = join(root, first)
await build({ configFile: join(root, 'vite.config.phone.ts'), logLevel: 'warn', build: { outDir } })
for (const copy of copies) {
  rmSync(join(root, copy), { recursive: true, force: true })
  cpSync(outDir, join(root, copy), { recursive: true })
}
