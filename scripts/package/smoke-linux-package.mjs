// Startet das gepackte Linux-Paket einmal wirklich (infrastructure/10), wie
// smoke-win-package.mjs unter Windows: frisches Profil, ein nachgebautes
// `claude` im PATH, eine Umgebung öffnen, ein Terminal anhängen, eine Zeile
// Ausgabe lesen, beenden, prüfen, dass kein Prozess bleibt. Der Ablauf steht in
// lib/smoke.mjs.
//
// Minimap sucht `claude` unter Linux über eine Login-Shell. Damit die Profile
// des Nutzers das nachgebaute nicht verdecken (etwa ~/.local/bin vorn im PATH),
// läuft die App mit eigenem HOME und ZDOTDIR, beide mit leeren Startdateien.
//
// Braucht eine Anzeige (DISPLAY oder WAYLAND_DISPLAY); ohne sie startet der Lauf
// sich unter `xvfb-run`, wenn es das gibt.
//
// `node scripts/package/smoke-linux-package.mjs [--break-terminal] [Ordner der entpackten App | Pfad zum AppImage]`
//   --break-terminal  das nachgebaute `claude attach` endet sofort: Der Lauf muss scheitern.
// Mit einem AppImage (release-workflow/02) liest der Lauf die Fuses aus dem
// entpackten Programm und startet das AppImage selbst; das braucht FUSE.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { extractAppImage, isAppImage } from '../lib/appimage.mjs'
import { fail } from '../lib/smoke.mjs'
import { runUnixSmoke } from '../lib/unix-smoke.mjs'

const args = process.argv.slice(2)
const breakTerminal = args.includes('--break-terminal')
const root = resolve(import.meta.dirname, '..', '..')

if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
  // Ohne Anzeige noch einmal unter einem virtuellen X-Server.
  if (process.env.MINIMAP_SMOKE_XVFB || spawnSync('xvfb-run', ['--help'], { stdio: 'ignore' }).error) {
    fail('Keine Anzeige (DISPLAY, WAYLAND_DISPLAY) und kein xvfb-run.')
  }
  const again = spawnSync('xvfb-run', ['-a', process.execPath, import.meta.filename, ...args], {
    stdio: 'inherit',
    env: { ...process.env, MINIMAP_SMOKE_XVFB: '1' }
  })
  process.exit(again.status ?? 1)
}

const given = resolve(args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist', 'linux-unpacked'))
const extracted = isAppImage(given) ? extractAppImage(given) : undefined
if (extracted && 'problem' in extracted) fail(extracted.problem)
// runUnixSmoke endet mit process.exit; der entpackte Ordner geht danach.
if (extracted) process.once('exit', extracted.remove)
// Der Name des Programms kommt aus package.json (`name`), nicht aus productName.
const program = join(extracted?.root ?? given, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name)
await runUnixSmoke(program, breakTerminal, 'linux', extracted ? given : program)
