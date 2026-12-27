// Live-Prüfung der echten App für Agenten (docs/howto/live-pruefung.md): startet die
// Dev-App mit eigenem Profil und DevTools-Port und bedient sie danach Befehl für Befehl
// über das DevTools-Protokoll: Bild, Klick, Eingabe, Text, Breite, Film, Protokoll, angehängte Sessions.
//
//   npm run live -- start --folder=C:\Projekte\Beispiel
//   npm run live -- click "text=Beispiel"     # den Ordner auf der Startseite öffnen
//   npm run live -- fill "input[aria-label=Suchen]" README
//   npm run live -- shot kopf --selector=header.bar
//   npm run live -- sessions        # an welche laufenden Sessions sich die App hängt
//   npm run live -- stop
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, openSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { chromium } from '@playwright/test'
import {
  attachedSessions,
  devArgs,
  filmOptions,
  liveRoot,
  parseCimJson,
  parseLiveArgs,
  parsePs,
  seedProfile,
  sheetColumns,
  sheetGrid,
  pngWidth,
  startOptions
} from '../lib/live-app.mjs'

const root = liveRoot()
const stateFile = join(root, 'state.json')
const repo = resolve(import.meta.dirname, '../..')
const { command, words, flags } = parseLiveArgs(process.argv.slice(2))

/** @typedef {{ pid: number, port: number, log: string, profile: string | undefined, shots: string }} LiveState */

/** @returns {LiveState | undefined} */
function readState() {
  return existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : undefined
}

/** @returns {LiveState} */
function requireState() {
  const state = readState()
  if (!state) fail('Keine Live-App gestartet: zuerst `npm run live -- start`.')
  return state
}

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(message)
  process.exit(1)
}

/** Antwortet die App unter dem Port? Dann gibt es die Seite der Oberfläche. */
async function reachable(port) {
  const answer = await fetch(`http://127.0.0.1:${port}/json/list`).catch(() => undefined)
  if (!answer?.ok) return false
  const targets = /** @type {{ type: string, url: string }[]} */ (await answer.json())
  return targets.some(({ type, url }) => type === 'page' && url.startsWith('http://localhost'))
}

/** Legt das Testprofil an und füllt es; `undefined` für das echte Profil. */
async function prepareProfile({ real, folder }) {
  if (real) return undefined
  const profile = await mkdtemp(join(root, 'profile-'))
  for (const [name, content] of Object.entries(seedProfile(folder, Date.now())))
    await writeFile(join(profile, name), content)
  return profile
}

/** Startet `electron-vite dev` abgelöst; die Konsole der Oberfläche landet mit `ELECTRON_ENABLE_LOGGING` im Protokoll. */
function spawnDev(port, profile, log) {
  // Das Paket gibt `bin/` nicht frei: über seine package.json, die es freigibt, zum Programm.
  const bin = join(
    dirname(createRequire(import.meta.url).resolve('electron-vite/package.json')),
    'bin',
    'electron-vite.js'
  )
  const out = openSync(log, 'w')
  const child = spawn(process.execPath, [bin, ...devArgs(port, profile)], {
    cwd: repo,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', out, out],
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' }
  })
  child.unref()
  return child
}

/** Wartet bis zu 120 s auf die Seite: `ready`, `exited` (gleich wieder beendet) oder `timeout`. */
async function waitReady(child, port) {
  let exited = false
  child.on('exit', () => (exited = true))
  for (const end = Date.now() + 120_000; Date.now() < end; await pause(500)) {
    if (await reachable(port)) return 'ready'
    if (exited) return 'exited'
  }
  return 'timeout'
}

async function start() {
  if (readState()) fail('Es läuft schon eine Live-App (`npm run live -- status`), erst `stop`.')
  const options = startOptions(flags)
  if (await reachable(options.port)) fail(`Port ${options.port} ist belegt: --port=<anderer>.`)
  // Die Handyseite von Remote Control baut electron-vite nicht mit (vite.config.phone.ts).
  execFileSync(process.execPath, [join(repo, 'scripts', 'package', 'phone-bundle.mjs')], { cwd: repo, stdio: 'ignore' })
  const shots = join(root, 'shots')
  await mkdir(shots, { recursive: true })
  const profile = await prepareProfile(options)
  const log = join(root, 'app.log')
  const child = spawnDev(options.port, profile, log)
  /** @type {LiveState} */
  const state = { pid: child.pid ?? 0, port: options.port, log, profile, shots }
  await writeFile(stateFile, JSON.stringify(state, null, 2))
  await report(await waitReady(child, options.port), state)
}

/** Meldet das Ergebnis von `start`; ohne bereite Seite räumt es die App wieder ab. */
async function report(outcome, { port, profile, log, shots }) {
  if (outcome === 'ready') {
    console.log(`Live-App bereit: Port ${port}, Profil ${profile ?? 'echt'}\nProtokoll ${log}\nBilder ${shots}`)
    process.exit(0)
  }
  await stop()
  const why =
    outcome === 'exited'
      ? 'endete gleich wieder. Läuft schon eine Minimap mit diesem Profil?'
      : 'war nach 120 s nicht bereit.'
  fail(`Die App ${why} Protokoll: ${log}`)
}

/** Beendet einen Prozess samt Kindern; ein schon beendeter ist kein Fehler. */
function killTree(pid) {
  if (process.platform === 'win32')
    return void spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    /* schon beendet */
  }
}

/** Beendet nur die selbst gestartete App samt ihren Kindprozessen. */
async function stop() {
  const state = readState()
  if (!state) return console.log('Keine Live-App gestartet.')
  killTree(state.pid)
  await rm(stateFile, { force: true })
  if (state.profile) await rm(state.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  console.log('Live-App beendet.')
}

/** Alle Prozesse des Rechners mit Elternprozess und Befehlszeile. */
function processList() {
  if (process.platform !== 'win32') {
    return parsePs(spawnSync('ps', ['-A', '-o', 'pid=,ppid=,args='], { encoding: 'utf8' }).stdout ?? '')
  }
  const script =
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress'
  return parseCimJson(
    spawnSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      .stdout ?? ''
  )
}

/**
 * Meldet die Sessions, an die sich die Live-App hängt (auch die Vorschau einer Karte tut das).
 * Beenden mit `claude stop <id>` nur nach Rückfrage: Es ist laufende Arbeit des Nutzers.
 */
function reportAttached(state) {
  const ids = attachedSessions(processList(), state.pid)
  if (!ids.length) return console.log('Angehängt: keine Session.')
  console.log(`Angehängt an ${ids.length} laufende Session(s): ${ids.join(', ')}. Nichts eingeben, was sie verändert.`)
}

/** Verbindet sich mit der Oberfläche, führt `work` aus und trennt wieder; die App läuft weiter. */
async function withPage(work) {
  const state = requireState()
  // Kein Befehl hängt still: Nach `--timeout` Sekunden (Vorgabe 90) bricht er mit Meldung ab.
  const seconds = Number(typeof flags.timeout === 'string' ? flags.timeout : 90)
  const watchdog = setTimeout(
    () => fail(`\`${command}\` nach ${seconds} s abgebrochen (--timeout=<s>).`),
    seconds * 1000
  )
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${state.port}`)
  try {
    const pages = browser.contexts().flatMap((context) => context.pages())
    const page = pages.find((candidate) => candidate.url().startsWith('http://localhost')) ?? pages[0]
    if (!page) fail('Die App zeigt keine Seite.')
    page.setDefaultTimeout(10_000)
    return await work(page, state)
  } finally {
    clearTimeout(watchdog)
    await browser.close().catch(() => {})
  }
}

/** Das erste sichtbare Element zum Selektor; ohne eines eine klare Meldung statt 30 s Warten. */
async function visible(page, selector) {
  const all = page.locator(selector)
  const shown = all.filter({ visible: true })
  if ((await shown.count()) === 0) fail(`Kein sichtbares Element für ${selector} (${await all.count()} im DOM).`)
  return shown.first()
}

/** Der Ausschnitt eines Elements, oder `undefined` für das ganze Fenster. */
async function clipOf(page, selector) {
  if (!selector) return undefined
  const box = await page.locator(selector).first().boundingBox()
  if (!box) fail(`Nicht sichtbar: ${selector}`)
  return box
}

/** Setzt Bilder (Pfade) im Fenster der App per Canvas zu einem Kontaktbogen zusammen. */
async function sheet(page, files, target) {
  const images = await Promise.all(files.map(async (file) => (await readFile(file)).toString('base64')))
  // Breite Bilder (etwa ganze Kopfzeilen) untereinander, schmale nebeneinander.
  const grid = sheetGrid(images.length, sheetColumns(pngWidth(await readFile(files[0]))))
  const source = `(async ({ images, cols, rows }) => {
    // Über Blob statt data:-URL: Die CSP der App lässt data:-Bilder nicht zu, onload käme nie.
    const loaded = await Promise.all(images.map((data) =>
      createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' }))))
    const w = Math.max(...loaded.map((i) => i.width)), h = Math.max(...loaded.map((i) => i.height))
    const canvas = document.createElement('canvas'); canvas.width = cols * (w + 4); canvas.height = rows * (h + 4)
    const context = canvas.getContext('2d'); context.fillStyle = '#ff00ff'; context.fillRect(0, 0, canvas.width, canvas.height)
    loaded.forEach((image, i) => context.drawImage(image, (i % cols) * (w + 4), Math.floor(i / cols) * (h + 4)))
    return canvas.toDataURL('image/png').split(',')[1]
  })(${JSON.stringify({ images, ...grid })})`
  await writeFile(target, Buffer.from(await page.evaluate(source), 'base64'))
  return target
}

const selector = typeof flags.selector === 'string' ? flags.selector : undefined
const name = (fallback) => words[0] ?? fallback

const commands = {
  start,
  stop,
  status: async () => {
    const state = readState()
    if (!state) return console.log('Keine Live-App gestartet.')
    console.log(JSON.stringify(state, null, 2))
    reportAttached(state)
  },
  // Bild des Fensters oder, mit --selector, eines Elements.
  shot: () =>
    withPage(async (page, state) => {
      const path = join(state.shots, `${name('bild')}.png`)
      await page.screenshot({ path, clip: await clipOf(page, selector) })
      console.log(path)
    }),
  // JavaScript in der Oberfläche; das Ergebnis als JSON.
  eval: () => withPage(async (page) => console.log(JSON.stringify(await page.evaluate(words.join(' ')), null, 1))),
  click: () =>
    withPage(async (page, state) => {
      await (await visible(page, words.join(' '))).click()
      // Ein Klick kann Karten oder Felder öffnen, die sich an laufende Sessions hängen.
      await pause(1500)
      reportAttached(state)
    }),
  sessions: async () => reportAttached(requireState()),
  text: () => withPage(async (page) => console.log(await (await visible(page, words[0] ?? 'body')).innerText())),
  // Text in ein Feld: `fill <selector> <text …>`. Ersetzt den Inhalt wie eine Eingabe (Vue sieht `input`), sendet nichts;
  // Senden ist ein eigener `click`. Nie in den Composer einer Session des Nutzers (docs/howto/live-pruefung.md).
  fill: () =>
    withPage(async (page, state) => {
      const [target, ...text] = words
      if (!target || !text.length) fail('fill <selector> <text …>')
      await (await visible(page, target)).fill(text.join(' '))
      reportAttached(state)
    }),
  // Breiten durchprobieren: `width <selector> 520 390 300`; das Element bekommt je Breite
  // `style.width`, seine Container Queries greifen. Danach bekommt es seine Breite zurück.
  width: () =>
    withPage(async (page, state) => {
      const [target, ...widths] = words
      if (!target || !widths.length) fail('width <selector> <px> [<px> …]')
      const element = page.locator(target).first()
      const before = await element.evaluate((node) => /** @type {any} */ (node).style.width)
      const files = []
      for (const width of widths) {
        await element.evaluate((node, px) => (/** @type {any} */ (node).style.width = `${px}px`), width)
        // Zwei Bilder abwarten: erst danach stehen Layout und Container Queries der neuen Breite.
        await page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))')
        const path = join(state.shots, `breite-${width}.png`)
        await page.screenshot({ path, clip: await clipOf(page, target) })
        files.push(path)
      }
      await element.evaluate((node, value) => (/** @type {any} */ (node).style.width = value), before)
      console.log(await sheet(page, files, join(state.shots, 'breiten.png')))
    }),
  // Film eines Übergangs: Klick auf <selector>, dann alle --every ms ein Bild, --frames Bilder;
  // mit --clip nur dieser Ausschnitt. Jedes fünfte Bild (--step) kommt auf den Kontaktbogen.
  film: () =>
    withPage(async (page, state) => {
      const { frames, every, step, clip } = filmOptions(flags)
      const mark = countLines(state.log)
      await page.locator(words.join(' ')).first().click()
      const files = []
      for (let i = 0; i < frames; i++) {
        const path = join(state.shots, `film-${String(i).padStart(3, '0')}.png`)
        await page.screenshot({ path, clip: await clipOf(page, clip) })
        files.push(path)
        await pause(every)
      }
      console.log(
        await sheet(
          page,
          files.filter((_, i) => i % step === 0),
          join(state.shots, 'film.png')
        )
      )
      console.log(`Protokoll ab Zeile ${mark}: npm run live -- logs --since=${mark}`)
    }),
  // Zeilenzahl des Protokolls, für `logs --since=<n>` nach einer Aktion.
  mark: async () => console.log(countLines(requireState().log)),
  logs: async () => {
    const lines = readFileSync(requireState().log, 'utf8').split(/\r?\n/)
    const since = Number(flags.since ?? Math.max(0, lines.length - Number(flags.tail ?? 100)))
    const grep = typeof flags.grep === 'string' ? flags.grep : undefined
    console.log(
      lines
        .slice(since)
        .filter((line) => !grep || line.includes(grep))
        .join('\n')
    )
  },
  help: async () =>
    console.log(
      readFileSync(new URL(import.meta.url), 'utf8')
        .split('\n')
        .slice(0, 8)
        .join('\n')
    )
}

/** @param {string} file */
function countLines(file) {
  return readFileSync(file, 'utf8').split(/\r?\n/).length
}

const run = commands[/** @type {keyof typeof commands} */ (command)]
if (!run) fail(`Unbekannter Befehl: ${command}. Befehle: ${Object.keys(commands).join(', ')}`)
await run()
