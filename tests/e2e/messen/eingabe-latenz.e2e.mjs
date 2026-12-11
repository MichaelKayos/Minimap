// Messung, keine Prüfung (terminal/62): Wie lange es von der Taste bis zum gemalten
// Zeichen dauert, in einer Session und in einer Shell, im Wechsel ohne und mit Last
// (eine zweite, verborgene Shell gibt dauernd aus). Läuft nur auf Verlangen:
// `node tests/e2e/run.mjs --stage=latenz` nach `npm run build:e2e`. Je Block eine
// Zeile JSON in `MINIMAP_LATENZ_OUT` (Vorgabe: `latenz.jsonl` unter den Protokollen
// des Laufs); auswerten mit `node scripts/measure/latenz-auswerten.mjs <Datei>`.
import { appendFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  e2eRoot,
  evaluateMain,
  find,
  inPage,
  page,
  pause,
  switchTo,
  test,
  waitUntil,
  windows
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

const out = process.env.MINIMAP_LATENZ_OUT ?? join(process.env.MINIMAP_E2E_ARTIFACTS ?? e2eRoot, 'latenz.jsonl')
/** Tasten je Block. */
const keysPerBlock = Number(process.env.MINIMAP_LATENZ_KEYS ?? 40)
/** Wie oft der Wechsel Leerlauf, Last wiederholt wird. */
const rounds = Number(process.env.MINIMAP_LATENZ_ROUNDS ?? 2)
const variant = process.env.MINIMAP_LATENZ_VARIANT ?? ''
const flood = join(e2eRoot, 'flut.js')
/** Solange es diese Datei gibt, gibt die Flut-Shell aus. */
const floodOn = join(e2eRoot, 'flut-an')

/** Gibt aus, solange `flut-an` existiert: farbige Zeilen, so schnell die PTY sie nimmt. */
const floodScript = `const { existsSync } = require('node:fs')
const on = ${JSON.stringify(floodOn)}
const block = ('\\x1b[32mline\\x1b[0m ' + 'x'.repeat(90) + '\\n').repeat(50)
;(function step() {
  if (existsSync(on)) process.stdout.write(block, step)
  else setTimeout(step, 50)
})()
`

async function openPolarstern() {
  const known = windows()
  await find('button*=Polarstern').click()
  await switchTo(await waitUntil(() => windows().find((candidate) => !known.includes(candidate)), { timeout: 20_000 }))
}

const backToGrid = async () => {
  await host.menu.clickIdOnPage('go-backToGrid', page()).catch(() => {})
  await pause(500)
}

/** Zeitmarken an der sichtbaren xterm-Instanz unter `selector`. */
function instrument(selector) {
  return inPage((selector) => {
    const hosts = [...document.querySelectorAll(selector)]
    // Sichtbar heißt: oben auf. Verborgene Shells liegen mit Größe darunter.
    const host = hosts.find((h) => {
      const box = h.getBoundingClientRect()
      const top = box.width > 0 && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return h.minimapTerminal && top && h.contains(top)
    })
    if (!host) return 'kein Terminal'
    const term = host.minimapTerminal
    host.__latId ??= String(Math.random())
    window.__lat = {
      origin: performance.timeOrigin,
      hostId: host.__latId,
      keys: [],
      data: [],
      writes: [],
      parsed: [],
      render: [],
      painted: [],
      longtasks: []
    }
    if (!host.__latInstalled) {
      host.__latInstalled = true
      const mine = () => window.__lat.hostId === host.__latId
      host.addEventListener(
        'keydown',
        (e) => mine() && window.__lat.keys.push([e.key, e.timeStamp, performance.now()]),
        true
      )
      term.onData((d) => mine() && window.__lat.data.push([d, performance.now()]))
      const write = term.write.bind(term)
      term.write = (d, cb) => {
        if (mine()) window.__lat.writes.push([typeof d === 'string' && d.length < 2000 ? d : '', performance.now()])
        return write(d, cb)
      }
      term.onWriteParsed(() => mine() && window.__lat.parsed.push(performance.now()))
      term.onRender(() => {
        if (!mine()) return
        const t = performance.now()
        window.__lat.render.push(t)
        const channel = new MessageChannel()
        channel.port1.addEventListener('message', () => window.__lat.painted.push([t, performance.now()]))
        channel.port1.start()
        channel.port2.postMessage(0)
      })
    }
    if (!window.__latLongtasks) {
      window.__latLongtasks = true
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__lat?.longtasks.push([e.startTime, e.duration])
      }).observe({ entryTypes: [/** @type {any} */ ('longtask')] })
    }
    host.querySelector('textarea')?.focus()
    return 'ok'
  }, selector)
}

/** Zeitmarken im Hauptprozess: Eingang der Eingabe, Senden der Ausgabe, Hänger der Ereignisschleife. */
function instrumentMain() {
  return evaluateMain(({ ipcMain, webContents }) => {
    const now = () => performance.timeOrigin + performance.now()
    globalThis.__latMain = { ipcIn: [], sendOut: [], stalls: [], bulkChars: 0, bulkSends: 0 }
    if (globalThis.__latHelper) globalThis.__latHelper.length = 0
    if (globalThis.__latMainInstalled) return
    globalThis.__latMainInstalled = true
    let last = now()
    setInterval(() => {
      const t = now()
      if (t - last > 40) globalThis.__latMain.stalls.push([t, t - last])
      last = t
    }, 10)
    for (const channel of ['shell.write', 'terminal.write'])
      ipcMain.prependListener(channel, (_event, input) => globalThis.__latMain.ipcIn.push([input?.data ?? '', now()]))
    for (const contents of webContents.getAllWebContents()) {
      const send = contents.send.bind(contents)
      contents.send = (channel, value, ...rest) => {
        if (channel === 'shell.data' || channel === 'terminal.data') {
          const data = value?.data ?? ''
          if (data.length > 2000) {
            globalThis.__latMain.bulkChars += data.length
            globalThis.__latMain.bulkSends++
          } else globalThis.__latMain.sendOut.push([data, now()])
        }
        return send(channel, value, ...rest)
      }
    }
  })
}

/** Tippt `keysPerBlock` Buchstaben mit zufälligem Abstand und schreibt den Block nach `out`. */
async function measureBlock(block) {
  await instrumentMain()
  const letters = 'qwertzuiopasdfghjklyxcvbnm'
  const keyboard = page().keyboard
  for (let index = 0; index < keysPerBlock; index++) {
    await keyboard.press(letters[index % letters.length] ?? 'q')
    await pause(90 + Math.random() * 70)
    if (block.target === 'shell' && index % 20 === 19) {
      await keyboard.press('Escape')
      await pause(300)
    }
  }
  await pause(500)
  const log = await inPage(() => window.__lat)
  const main = await evaluateMain(() => ({ ...globalThis.__latMain, helper: globalThis.__latHelper ?? [] }))
  appendFileSync(out, JSON.stringify({ ...block, variant, log, main }) + '\n')
  console.log(
    `${variant} ${block.target} ${block.phase} Runde ${block.round}: ${log.data.length} Tasten, Stoß ${(main.bulkChars / 1e6).toFixed(1)} MB`
  )
}

/** Öffnet die Session im Vollbild. */
async function openSession() {
  await backToGrid()
  await page().locator('.raster > article:not(.shell) .open-session').first().click()
  await pause(1500)
}

/** Öffnet die Shell, in der nicht die Flut läuft: In der Flut-Shell steht ihr Befehl. */
async function openTypingShell() {
  await backToGrid()
  const marked = await inPage(() => {
    const text = (host) => {
      const buffer = host.minimapTerminal?.buffer.active
      let all = ''
      for (let row = 0; row < (buffer?.length ?? 0); row++) all += buffer.getLine(row)?.translateToString(true) ?? ''
      return all
    }
    const tiles = [...document.querySelectorAll('.raster > article.shell')]
    for (const tile of tiles) tile.removeAttribute('data-latenz')
    const typing = tiles.find((tile) => {
      const host = tile.querySelector('.host')
      return host && !text(host).includes('flut.js')
    })
    typing?.setAttribute('data-latenz', 'tippen')
    return tiles.length
  })
  if (marked !== 2) throw new Error(`Zwei Shells erwartet, ${marked} gefunden`)
  await page().locator('.raster > article.shell[data-latenz="tippen"] .open-session').click()
  await pause(1500)
}

test('Eingabe-Latenz messen', async () => {
  test.setTimeout(1_800_000)
  writeFileSync(flood, floodScript)
  rmSync(floodOn, { force: true })
  await openPolarstern()

  // Eine Session mit nachgebautem `claude`, das jede Taste zurückgibt.
  await find('button*=Neue Session', find('main')).click()
  await waitUntil(
    () =>
      inPage(() => {
        const buffer = document.querySelector('.fullscreen:not(.hidden) .host')?.minimapTerminal?.buffer.active
        if (!buffer) return false
        for (let row = 0; row < buffer.length; row++)
          if (buffer.getLine(row)?.translateToString(true).includes('Bereit.')) return true
        return false
      }),
    { timeout: 40_000 }
  )

  // Zwei Shells: In die zweite kommt die Flut, sie gibt aus, solange `flut-an` existiert; in die erste wird getippt.
  for (let shell = 0; shell < 2; shell++) {
    await backToGrid()
    await find('.new-actions button.new-terminal').click()
    await pause(4000)
  }
  await instrument('.shell-pane.current .stage .host')
  await page().keyboard.type(`& "${process.execPath}" "${flood}"`)
  await page().keyboard.press('Enter')
  await pause(1000)

  for (let round = 1; round <= rounds; round++) {
    for (const phase of ['leer', 'last']) {
      if (phase === 'last') writeFileSync(floodOn, '')
      else rmSync(floodOn, { force: true })
      await pause(1500)
      await openSession()
      console.log('Session', await instrument('.fullscreen:not(.hidden) .host'))
      await measureBlock({ target: 'session', phase, round })
      await openTypingShell()
      console.log('Shell', await instrument('.shell-pane.current .stage .host'))
      await measureBlock({ target: 'shell', phase, round })
    }
  }
  rmSync(floodOn, { force: true })
})
