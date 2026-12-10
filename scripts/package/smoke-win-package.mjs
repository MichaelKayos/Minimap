// Startet das gepackte Windows-Paket einmal wirklich (Q9, Architektur-Plan 6.5):
// frisches Profil, ein nachgebautes `claude` im PATH, eine Umgebung öffnen,
// ein Terminal anhängen, eine Zeile Ausgabe lesen, beenden, prüfen, dass kein
// Prozess bleibt. Der Ablauf steht in lib/smoke.mjs, gemeinsam mit Linux.
//
// `node scripts/package/smoke-win-package.mjs [--break-terminal] [Ordner der entpackten App]`
//   --break-terminal  das nachgebaute `claude attach` endet sofort: Der Lauf muss scheitern.
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { fuseProblems } from '../lib/fuses.mjs'
import { attachAndClose, fail, fakeClaude, finish, workFolders } from '../lib/smoke.mjs'

const args = process.argv.slice(2)
const breakTerminal = args.includes('--break-terminal')
const root = resolve(import.meta.dirname, '..', '..')
const unpacked = resolve(args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist', 'win-unpacked'))
const exe = join(unpacked, 'Minimap.exe')
if (!existsSync(exe)) fail(`${exe} fehlt. Erst „npm run build:win“.`)
// Die Fuses des Pakets (technik/102) gelten schon vor dem Start.
const wrongFuses = fuseProblems(exe)
if (wrongFuses.length) fail(wrongFuses.join('; '))

const PORT = 9347
const work = mkdtempSync(join(tmpdir(), 'minimap-smoke-'))
const { bin, project, profile, claudeHome } = workFolders(work)
// Die Oberfläche öffnet nur Umgebungen aus der Liste; neue kommen sonst über den Dialog.
// Der echte Pfad (nicht die 8.3-Kurzform von %TEMP%) gilt auch für das nachgebaute `claude`: Sonst passt die Session nicht zur Umgebung.
const projectPath = realpathSync.native(project)
writeFileSync(join(profile, 'environments.json'), JSON.stringify([{ path: projectPath, openedAt: Date.now() }]))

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

const app = spawn(exe, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`], { env, stdio: 'ignore' })
const failure = await attachAndClose(PORT, projectPath)
await finish({ app, leftover, work, failure })

/** Prozesse, die zu diesem Lauf gehören: das Paket oder das nachgebaute claude. */
function leftover() {
  const script = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -notlike '*Get-CimInstance*' } | Where-Object { $_.ExecutablePath -like '${unpacked.replaceAll("'", "''")}*' -or $_.CommandLine -like '*${work.replaceAll("'", "''")}*' } | Select-Object Name, ProcessId | ConvertTo-Json -Compress`
  const out = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim()
  if (!out) return []
  const parsed = JSON.parse(out)
  return (Array.isArray(parsed) ? parsed : [parsed])
    .filter((p) => p.ProcessId !== process.pid)
    .map((p) => ({ pid: p.ProcessId, name: p.Name }))
}
