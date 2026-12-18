// Der Paketschritt von `npm run check:full` (infrastructure/10): baut das Paket des
// Systems, auf dem er läuft, prüft seinen Inhalt und startet es einmal.
//   Windows: build:win (prüft danach mit check-win-package.mjs), smoke-win-package.mjs
//   Linux:   build:linux (prüft danach mit check-linux-package.mjs), smoke-linux-package.mjs
//   macOS:   build:mac (prüft danach mit check-mac-package.mjs), smoke-mac-package.mjs
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const steps = {
  win32: { build: 'build:win', smoke: 'smoke-win-package.mjs' },
  linux: { build: 'build:linux', smoke: 'smoke-linux-package.mjs' },
  darwin: { build: 'build:mac', smoke: 'smoke-mac-package.mjs' }
}[process.platform]

if (!steps) {
  console.log(`Paketprüfung: für ${process.platform} noch keine. Übersprungen.`)
  process.exit(0)
}

/** Ein Schritt; scheitert er, endet der Lauf mit seinem Exit-Code. */
function run(command, args) {
  // npm ist unter Windows eine .cmd-Datei: Die startet Node nur über die Shell.
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: command === 'npm' && process.platform === 'win32'
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('npm', ['run', steps.build])
run(process.execPath, [join(import.meta.dirname, steps.smoke)])
