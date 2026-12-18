// Startet das gepackte Windows-Paket einmal wirklich (Q9, Architektur-Plan 6.5):
// frisches Profil, ein nachgebautes `claude` im PATH, eine Umgebung öffnen,
// ein Terminal anhängen, eine Zeile Ausgabe lesen, beenden, prüfen, dass kein
// Prozess bleibt. Der Ablauf steht in lib/smoke.mjs, gemeinsam mit Linux.
//
// `node scripts/package/smoke-win-package.mjs [--break-terminal] [Ordner der entpackten App]`
//   --break-terminal  das nachgebaute `claude attach` endet sofort: Der Lauf muss scheitern.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { fuseProblems } from '../lib/fuses.mjs'
import { attachAndClose, fail, fakeClaude, finish, seedSmokeProfile, workFolders } from '../lib/smoke.mjs'
import { windowsSmokeJob } from '../lib/win-smoke.mjs'

const args = process.argv.slice(2)
const breakTerminal = args.includes('--break-terminal')
const root = resolve(import.meta.dirname, '..', '..')
const unpacked = resolve(args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist', 'win-unpacked'))
const exe = join(unpacked, 'Minimap.exe')
if (!existsSync(exe)) fail(`${exe} fehlt. Erst „npm run build:win“.`)
// Die Fuses des Pakets (security/03) gelten schon vor dem Start.
const wrongFuses = fuseProblems(exe)
if (wrongFuses.length) fail(wrongFuses.join('; '))

const addon = createRequire(import.meta.url)(join(unpacked, 'resources', 'job-object', 'job_object.node'))
const leftover = windowsSmokeJob(addon)
const work = mkdtempSync(join(tmpdir(), 'minimap-smoke-'))
const { bin, project, profile, claudeHome } = workFolders(work)
// Der echte Pfad (nicht die 8.3-Kurzform von %TEMP%) gilt auch für das nachgebaute `claude`: Sonst passt die Session nicht zur Umgebung.
const projectPath = realpathSync.native(project)
seedSmokeProfile(profile, projectPath)

// Wie npm es anlegt: claude.cmd ruft ein Skript mit dem node.exe aus dem PATH.
writeFileSync(join(bin, 'claude.cmd'), '@ECHO off\r\nnode "%~dp0\\claude.js" %*\r\n')
writeFileSync(join(bin, 'claude.js'), fakeClaude({ project: projectPath, breakTerminal }))

const env = {
  ...process.env,
  PATH: [bin, process.env.PATH].join(delimiter),
  CLAUDE_CONFIG_DIR: claudeHome,
  MINIMAP_LANGUAGE: 'de'
}
for (const name of ['ELECTRON_RUN_AS_NODE', 'TERM_PROGRAM', 'WT_SESSION', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT'])
  delete env[name]

// Wie bei Playwright soll Chromium das Terminal im Test auch dann zeichnen,
// wenn ein anderes Fenster das fokussierte Testfenster verdeckt.
const app = spawn(
  exe,
  [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--disable-backgrounding-occluded-windows'],
  {
    env,
    stdio: ['ignore', 'ignore', 'pipe']
  }
)
await once(app, 'spawn')
const failure = await attachAndClose(app, projectPath)
await finish({ app, leftover, work, failure })
