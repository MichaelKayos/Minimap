// Der gemeinsame Ablauf der Rauchtests der Pakete (smoke-win-package.mjs,
// smoke-linux-package.mjs): ein nachgebautes `claude`, eine Umgebung öffnen,
// ein Terminal anhängen und eine Zeile lesen, dann beenden und prüfen, dass
// kein Prozess bleibt. Was je System anders ist, geben die Skripte hinein.
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { devtools, until } from './devtools.mjs'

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
 * Öffnet in der laufenden App die Umgebung `project`, wartet, bis ein
 * angehängtes Terminal `LINE` zeigt, und schließt dann alle Fenster. Gibt den
 * Fehler zurück, statt ihn zu werfen: Aufräumen kommt danach in jedem Fall.
 */
export async function attachAndClose(port, project) {
  const { targets, page, connect } = devtools(port)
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
    () => start.evaluate('typeof window.minimap?.environments'),
    (type) => type === 'object',
    30_000
  )
  if (!ready) throw new Error('Die Startseite lädt nicht.')
  // Nicht warten: Das Startfenster schließt, sobald die Umgebung offen ist.
  await start.evaluate(`void window.minimap.environments.open(${JSON.stringify(project)}), 1`)
}

/** Wartet, bis ein angehängtes Terminal in einem der Fenster `LINE` zeigt. */
function terminalShowsLine(targets, connect) {
  const anyShows = async () => {
    for (const target of await targets()) {
      const text = await (
        await connect(target)
      ).evaluate(`document.querySelector('article.has-live .xterm-rows')?.innerText ?? ''`)
      if (text.includes(LINE)) return true
    }
    return undefined
  }
  return until(anyShows, Boolean, 30_000)
}

async function closeAll(targets, connect) {
  for (const target of await targets()) await (await connect(target)).evaluate('window.close(), 1').catch(() => {})
}

/** Was die Kacheln zeigen, gekürzt: für die Meldung, wenn der Lauf scheitert. */
async function tiles(targets, connect) {
  const texts = []
  for (const target of await targets().catch(() => [])) {
    const text = await (
      await connect(target)
    )
      .evaluate(
        "[...document.querySelectorAll('article')].map((a) => a.className + ': ' + a.innerText).join(' // ') || document.body.innerText"
      )
      .catch(() => '')
    texts.push(`[${target.title}] ${String(text).replace(/\s+/g, ' ').slice(0, 600)}`)
  }
  return texts.join(' | ') || '(keine)'
}

/**
 * Wartet, bis die App endet und kein Prozess des Laufs bleibt, beendet sonst
 * die übrigen, löscht den Arbeitsordner und endet mit dem Ergebnis.
 * `leftover()` gibt die Prozesse des Laufs als `{ pid, name }`.
 */
export async function finish({ app, leftover, work, failure, signal = 'SIGTERM', settle = 1000 }) {
  const ended = await until(() => app.exitCode !== null || app.signalCode !== null, Boolean, 15_000)
  const left = await settledLeftover(leftover)
  if (!ended || left.length) stop([app.pid, ...left.map((p) => p.pid)], signal)
  await pause(settle)
  removeWork(work)
  const problem = problemOf(failure, ended, left)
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

/** Was schiefging, in dieser Reihenfolge: der Ablauf, das Beenden, übrige Prozesse. */
function problemOf(failure, ended, left) {
  if (failure) return failure.message
  if (!ended) return 'Die App hat sich nach dem Schließen der Fenster nicht beendet.'
  if (left.length) return `Nach dem Beenden laufen noch: ${left.map((p) => `${p.name} (${p.pid})`).join(', ')}`
  return undefined
}

function stop(pids, signal) {
  for (const pid of pids) {
    try {
      process.kill(pid, signal)
    } catch {
      /* schon weg */
    }
  }
}

function removeWork(work) {
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  } catch {
    console.warn(`Arbeitsordner nicht gelöscht: ${work}`)
  }
}

export function fail(message) {
  console.error(`Rauchtest gescheitert: ${message}`)
  process.exit(1)
}
