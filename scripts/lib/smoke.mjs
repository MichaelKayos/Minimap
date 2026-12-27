// Der gemeinsame Ablauf der Rauchtests der Pakete (smoke-win-package.mjs,
// smoke-linux-package.mjs, smoke-mac-package.mjs): ein nachgebautes `claude`, eine Umgebung öffnen,
// ein Terminal anhängen und eine Zeile lesen, dann beenden und prüfen, dass
// kein Prozess bleibt. Was je System anders ist, geben die Skripte hinein.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { devtools, until } from './devtools.mjs'
import { emptyLoginHome } from './login-home.mjs'

/** Die Zeile, die das nachgebaute `claude attach` ausgibt und der Test im Terminal sucht. */
const LINE = 'Rauchzeichen aus dem Paket'

/**
 * Der Rumpf des nachgebauten `claude`, ohne Kopfzeile: Es kennt eine
 * Hintergrund-Session in `project`, gibt beim Anhängen `LINE` aus und wartet;
 * mit `breakTerminal` endet `attach` sofort.
 */
export function fakeClaude({ project, breakTerminal }) {
  return `
const args = process.argv.slice(2)
const session = { sessionId: '00000000-0000-4000-8000-00000000500e', id: 'smoke001', kind: 'background',
  status: 'idle', cwd: ${JSON.stringify(project)}, startedAt: ${Date.now()} }
if (args[0] === 'agents') console.log(JSON.stringify([session]))
else if (args[0] === 'attach' && args[1] === '--help') console.log('Usage: claude attach [options] <id>')
else if (args[0] === 'attach') {
  if (${Boolean(breakTerminal)}) process.exit(1)
  process.stdout.write(${JSON.stringify(LINE)} + '\\r\\n')
  process.stdin.resume()
} else if (args[0] === '--version') console.log('2.1.336 (Claude Code)')
else process.exit(2)
`
}

/**
 * Legt im Arbeitsordner `work` die Ordner des Laufs an: `bin` für das
 * nachgebaute `claude`, das Projekt, das Profil der App und `CLAUDE_CONFIG_DIR`.
 */
export function workFolders(work) {
  const folders = {
    bin: join(work, 'bin'),
    project: join(work, 'Projekt'),
    profile: join(work, 'Profil'),
    claudeHome: join(work, 'claude-home')
  }
  for (const dir of Object.values(folders)) mkdirSync(dir, { recursive: true })
  return folders
}

/**
 * Füllt das frische Profil `profile`: Die Oberfläche öffnet nur bekannte
 * Umgebungen, darum steht `project` in der Liste; der Einrichtungsdialog
 * bleibt aus. Schließen verbirgt die Fenster, solange ein Tray steht
 * (app-rahmen/79, Vorgabe `tray` aus app-rahmen/80). Der Rauchtest prüft das
 * Beenden ohne Restprozess über das Schließen der Fenster, darum beendet
 * Schließen in seinem Profil die App.
 */
export function seedSmokeProfile(profile, project) {
  writeFileSync(join(profile, 'environments.json'), JSON.stringify([{ path: project, openedAt: Date.now() }]))
  writeFileSync(join(profile, 'settings.json'), JSON.stringify({ setupAutoOffer: false, closeButton: 'quit' }))
}

/** Linux und macOS suchen claude über die Login-Shell. Sie bekommt ein eigenes Zuhause. */
export function unixSmokeProfile(work, breakTerminal) {
  const folders = workFolders(work)
  const { bin, project, profile, claudeHome } = folders
  seedSmokeProfile(profile, project)

  // Mit festem node: Ein node aus nvm stünde in der Login-Shell nicht sicher im PATH.
  writeFileSync(join(bin, 'claude'), `#!${process.execPath}\n${fakeClaude({ project, breakTerminal })}`, {
    mode: 0o755
  })
  const env = {
    ...emptyLoginHome(join(work, 'home')),
    CLAUDE_CONFIG_DIR: claudeHome,
    MINIMAP_LANGUAGE: 'de'
  }
  return { bin, project, profile, env }
}

/**
 * Öffnet in der laufenden App die Umgebung `project`, wartet, bis ein
 * angehängtes Terminal `LINE` zeigt, und schließt dann alle Fenster. Gibt den
 * Fehler zurück, statt ihn zu werfen: Aufräumen kommt danach in jedem Fall.
 */
export async function attachAndClose(app, project) {
  const { targets, page, connect } = devtools(app)
  try {
    await openEnvironment(await page((target) => target.type === 'page'), project)
    if (!(await terminalShowsLine(targets, connect)))
      throw new Error(`Das Terminal zeigt „${LINE}“ nicht. Die Kacheln zeigen: ${await tiles(targets, connect)}`)
    console.log(`Terminal angehängt, Ausgabe gelesen: ${LINE}`)
    await closeAll(targets, connect)
    return undefined
  } catch (error) {
    return error
  }
}

/** Wartet auf die Startseite `start` und öffnet darin die Umgebung `project`. */
async function openEnvironment(start, project) {
  const ready = await until(
    (end) => start.evaluate('typeof window.minimap?.environments', end),
    (type) => type === 'object',
    30_000
  )
  if (!ready) throw new Error('Die Startseite lädt nicht.')
  // Nicht warten: Das Startfenster schließt, sobald die Umgebung offen ist.
  await start.evaluate(`void window.minimap.environments.open(${JSON.stringify(project)}), 1`)
}

/** Wartet, bis ein angehängtes Terminal in einem der Fenster `LINE` zeigt. */
function terminalShowsLine(targets, connect) {
  const anyShows = async (end) => {
    for (const target of await targets(end)) {
      const text = await (
        await connect(target, end)
      ).evaluate(`document.querySelector('article.has-live .xterm-rows')?.innerText ?? ''`, end)
      if (text.includes(LINE)) return true
    }
    return undefined
  }
  return until(anyShows, Boolean, 30_000)
}

async function closeAll(targets, connect) {
  const end = Date.now() + 5_000
  const pages = await targets(end)
  if (!pages.length) throw new Error('Das Paket hat vor dem Schließen kein Fenster mehr.')
  for (const target of pages) await (await connect(target, end)).close(end)
}

/** Was die Kacheln zeigen, gekürzt: für die Meldung, wenn der Lauf scheitert. */
async function tiles(targets, connect) {
  const texts = []
  const end = Date.now() + 5_000
  for (const target of await targets(end).catch(() => [])) {
    const text = await (
      await connect(target, end)
    )
      .evaluate(
        "[...document.querySelectorAll('article')].map((a) => a.className + ': ' + a.innerText).join(' // ') || document.body.innerText",
        end
      )
      .catch(() => '')
    texts.push(`[${target.title}] ${String(text).replace(/\s+/g, ' ').slice(0, 600)}`)
  }
  return texts.join(' | ') || '(keine)'
}

/**
 * Beendet nur die selbst gestartete App über ihr Prozessobjekt. Die PIDs aus
 * `leftover()` können schon neu vergeben sein und dienen nur der Fehlermeldung.
 */
export async function finish({ app, leftover, work, failure, signal = 'SIGTERM', settle = 1000 }) {
  const ended = await until(() => !running(app), Boolean, 15_000)
  const left = await settledLeftover(leftover)
  if (running(app)) app.kill(signal)
  await pause(settle)
  removeWork(work)
  const problem = problemOf(failure, ended, left, app)
  if (problem) fail(problem)
  console.log('Paket gestartet, Terminal angehängt, App beendet, kein Prozess übrig.')
  process.exit(0)
}

/** Die Prozesse des Laufs, die nach kurzem Warten noch laufen. */
async function settledLeftover(leftover) {
  const none = await until(
    () => leftover(),
    (list) => list.length === 0,
    5_000
  )
  return none ?? leftover()
}

function running(app) {
  return app.exitCode === null && app.signalCode === null
}

function exitProblem(app, ended) {
  if (!ended) return `App (PID ${app.pid}) nach 15 s nicht beendet.`
  if (app.exitCode !== 0) return `App endete mit ${app.signalCode ?? app.exitCode}.`
  return ''
}

/** Auch nach einem Fehler beim Schließen bleibt sichtbar, wer noch lief. */
function problemOf(failure, ended, left, app) {
  const problems = [failure, exitProblem(app, ended)]
  if (left.length) problems.push(`Noch laufende Prozesse: ${left.map((p) => `${p.name} (${p.pid})`).join(', ')}`)
  return problems.filter(Boolean).join(' ')
}

function removeWork(work) {
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  } catch {
    console.warn(`Arbeitsordner nicht gelöscht: ${work}`)
  }
}

/** @returns {never} */
export function fail(message) {
  console.error(`Rauchtest gescheitert: ${message}`)
  process.exit(1)
}
