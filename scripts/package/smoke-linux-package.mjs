// Startet das gepackte Linux-Paket einmal wirklich (technik/44), wie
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
// `node scripts/package/smoke-linux-package.mjs [--break-terminal] [Ordner der entpackten App]`
//   --break-terminal  das nachgebaute `claude attach` endet sofort: Der Lauf muss scheitern.
import { spawn, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { emptyLoginHome } from '../lib/login-home.mjs'
import { fuseProblems } from '../lib/fuses.mjs'
import { attachAndClose, fail, fakeClaude, finish, workFolders } from '../lib/smoke.mjs'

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

const unpacked = resolve(args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist', 'linux-unpacked'))
// Der Name des Programms kommt aus package.json (`name`), nicht aus productName.
const program = join(unpacked, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name)
if (!existsSync(program)) fail(`${program} fehlt. Erst „npm run build:linux“.`)
// Die Fuses des Pakets (technik/102) gelten schon vor dem Start.
const wrongFuses = fuseProblems(program)
if (wrongFuses.length) fail(wrongFuses.join('; '))

const PORT = 9348
const work = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-smoke-')))
const { bin, project, profile, claudeHome } = workFolders(work)
// Die Oberfläche öffnet nur Umgebungen aus der Liste; neue kommen sonst über den Dialog.
writeFileSync(join(profile, 'environments.json'), JSON.stringify([{ path: project, openedAt: Date.now() }]))
// Der Dialog „Projekt einrichten“ ginge sonst von selbst auf.
writeFileSync(join(profile, 'settings.json'), JSON.stringify({ setupAutoOffer: false }))

// Mit festem node: Ein node aus nvm stünde in der Login-Shell nicht sicher im PATH.
const claude = join(bin, 'claude')
writeFileSync(claude, `#!${process.execPath}\n${fakeClaude({ project, breakTerminal })}`)
chmodSync(claude, 0o755)

const env = {
  ...process.env,
  PATH: [bin, process.env.PATH].join(delimiter),
  ...emptyLoginHome(join(work, 'home')),
  CLAUDE_CONFIG_DIR: claudeHome,
  MINIMAP_LANGUAGE: 'de'
}
for (const name of ['ELECTRON_RUN_AS_NODE', 'TERM_PROGRAM', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'XDG_CONFIG_HOME'])
  delete env[name]

// Unter Linux zeichnen Terminals mit WebGL ins Canvas; die Zeile stünde dann nirgends im DOM.
// Ohne GPU und ohne Software-Rasterizer gibt es kein WebGL, und die App zeichnet im DOM,
// wie unter Windows immer. (`--disable-webgl` und `--disable-3d-apis` ließen WebGL hier an.)
const app = spawn(
  program,
  [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--disable-gpu', '--disable-software-rasterizer'],
  { env, stdio: 'ignore' }
)
const failure = await attachAndClose(PORT, project)
await finish({ app, leftover, work, failure, signal: 'SIGKILL', settle: 500 })

/** Prozesse, die zu diesem Lauf gehören: das Paket oder das nachgebaute claude, aus /proc. */
function leftover() {
  return readdirSync('/proc')
    .map(Number)
    .filter((pid) => Number.isInteger(pid) && pid !== process.pid)
    .map(processOf)
    .filter((found) => found !== undefined && (found.exe.startsWith(unpacked) || found.command.includes(work)))
    .map((found) => /** @type {NonNullable<typeof found>} */ (found))
    .map(({ pid, command, exe }) => ({ pid, name: command.split(' ')[0] || exe }))
}

/** Befehlszeile und Programm eines Prozesses; `undefined`, wenn er schon weg ist. */
function processOf(pid) {
  try {
    const command = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ')
    let exe = ''
    try {
      exe = readlinkSync(`/proc/${pid}/exe`)
    } catch {
      /* Prozess eines anderen Nutzers */
    }
    return { pid, command, exe }
  } catch {
    return undefined
  }
}
