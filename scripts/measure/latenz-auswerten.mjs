// Wertet die Messung der Eingabe-Latenz aus (terminal/62, `tests/e2e/messen/eingabe-latenz.e2e.mjs`):
// je Fassung, Ziel (Session, Shell) und Phase (leer, last) Median und p95 je Abschnitt des Wegs
// einer Taste. Mit Zeitmarken aus einem Helfer mit Messpunkten (`MINIMAP_LATENZ_LOG`, ein eigens
// dafür veränderter Bau) teilt es den Weg durch Helfer und ConPTY weiter auf.
// Aufruf: node scripts/measure/latenz-auswerten.mjs <latenz.jsonl> [<Präfix von MINIMAP_LATENZ_LOG>]
import { existsSync, readFileSync } from 'node:fs'

const [file, logPrefix] = process.argv.slice(2)
if (!file) {
  console.error('Aufruf: node scripts/measure/latenz-auswerten.mjs <latenz.jsonl> [<Präfix von MINIMAP_LATENZ_LOG>]')
  process.exit(2)
}

/** @param {string} path */
const lines = (path) =>
  existsSync(path)
    ? readFileSync(path, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : []
const helperEvents = logPrefix ? lines(`${logPrefix}.helper.jsonl`) : []
const echoes = logPrefix ? lines(`${logPrefix}.echo.jsonl`) : []

/** Ohne Escape-Folgen: Darin steht das Zeichen der Taste. */
/** ESC und BEL als Zeichen, nicht im Muster: Escape-Folgen (CSI, OSC, Zeichensatz, zwei Zeichen). */
const ESC = String.fromCharCode(27)
const BEL = String.fromCharCode(7)
const SEQUENCES = new RegExp(
  `${ESC}\\[[0-9;?]*[ -/]*[@-~]|${ESC}\\][^${BEL}${ESC}]*(${BEL}|${ESC}\\\\)|${ESC}[()][0-9A-Za-z]|${ESC}.`,
  'g'
)
const strip = (/** @type {string} */ text) => text.replace(SEQUENCES, '')
const quantile = (/** @type {number[]} */ values, /** @type {number} */ q) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? NaN
}

/** Je Taste die Zeitpunkte ihres Wegs, in ms seit 1970 (alle Prozesse zählen gleich). */
function keyPath(block, letter, renderedAt) {
  const { log, main } = block
  const origin = log.origin
  const at = origin + renderedAt
  const key = [...log.keys].reverse().find(([name, , handled]) => name === letter && handled <= renderedAt + 0.5)
  const ipcIn = main.ipcIn.find(([data, time]) => data === letter && time >= at - 5 && time < at + 1000)?.[1]
  const write = log.writes.find(([data, time]) => origin + time > at && strip(data).includes(letter))
  const rendererWrite = write && origin + write[1]
  const mainSend = main.sendOut.find(
    ([data, time]) =>
      ipcIn !== undefined && time >= ipcIn && strip(data).includes(letter) && (!rendererWrite || time <= rendererWrite)
  )?.[1]
  const parsed = rendererWrite && log.parsed.find((time) => origin + time >= rendererWrite)
  const rendered = parsed && log.render.find((time) => time >= parsed)
  const painted = rendered && log.painted.find(([time]) => time === rendered)?.[1]
  const path = {
    key: key && origin + key[1],
    onData: at,
    ipcIn,
    mainSend,
    rendererWrite,
    parsed: parsed && origin + parsed,
    painted: painted && origin + painted
  }
  // Mit Messpunkten im Helfer: Weg durch Helfer und ConPTY.
  const post = main.helper.find(
    ([kind, , time, what, length]) =>
      kind === 'mp' && what === 'write' && length === 1 && ipcIn && time >= ipcIn && time < ipcIn + 200
  )
  if (!post) return path
  const [, id, postedAt] = post
  const received = helperEvents.find(
    ([kind, other, , mainTime]) => kind === 'write' && other === id && mainTime === postedAt
  )
  const written =
    received && helperEvents.find(([kind, other, time]) => kind === 'wdone' && other === id && time >= received[2])
  const echo =
    block.target === 'session' &&
    received &&
    echoes.find(([data, time]) => data === letter && time >= received[2] - 2 && time < received[2] + 1000)
  const read =
    written &&
    helperEvents.find(
      ([kind, other, time, , data]) =>
        kind === 'd' && other === id && time >= written[2] && strip(data).includes(letter)
    )
  const sent = read && helperEvents.find(([kind, other, time]) => kind === 's' && other === id && time >= read[2])
  const arrived =
    sent && main.helper.find(([kind, other, , helperTime]) => kind === 'mr' && other === id && helperTime === sent[2])
  const window = [ipcIn ?? at, arrived?.[2] ?? (ipcIn ?? at) + 200]
  const during = (/** @type {string} */ kind) =>
    helperEvents.filter(([name, , time]) => name === kind && time >= window[0] && time <= window[1]).length
  return {
    ...path,
    posted: postedAt,
    helperIn: received?.[2],
    ptyWritten: written?.[2],
    echo: echo?.[1],
    helperRead: read?.[2],
    helperSend: sent?.[2],
    mainIn: arrived?.[2],
    flow: during('pause') + during('resume'),
    helperLag: helperEvents.filter(
      ([name, , time, gap]) => name === 'hlag' && time >= window[0] && time - gap <= window[1]
    ).length,
    mainStall: main.stalls.filter(([time, gap]) => time >= window[0] && time - gap <= window[1]).length
  }
}

/** @type {[string, string, string][]} */
const hops = [
  ['Taste -> onData (Oberfläche)', 'key', 'onData'],
  ['onData -> Hauptprozess', 'onData', 'ipcIn'],
  ['Hauptprozess -> an Helfer', 'ipcIn', 'posted'],
  ['an Helfer -> im Helfer', 'posted', 'helperIn'],
  ['im Helfer -> pty.write zurück', 'helperIn', 'ptyWritten'],
  ['pty.write -> Programm liest (ConPTY ein)', 'ptyWritten', 'echo'],
  ['Programm -> Helfer liest (ConPTY aus)', 'echo', 'helperRead'],
  ['pty.write -> Helfer liest (ConPTY + Programm)', 'ptyWritten', 'helperRead'],
  ['Helfer liest -> Helfer sendet (Bündler)', 'helperRead', 'helperSend'],
  ['Helfer sendet -> Hauptprozess', 'helperSend', 'mainIn'],
  ['Hauptprozess -> an Oberfläche', 'mainIn', 'mainSend'],
  ['Hauptprozess ein -> aus (gesamt)', 'ipcIn', 'mainSend'],
  ['an Oberfläche -> xterm.write', 'mainSend', 'rendererWrite'],
  ['xterm.write -> verarbeitet', 'rendererWrite', 'parsed'],
  ['verarbeitet -> gemalt', 'parsed', 'painted'],
  ['xterm.write -> gemalt', 'rendererWrite', 'painted'],
  ['GESAMT Taste -> gemalt', 'key', 'painted']
]

const groups = new Map()
for (const block of lines(file)) {
  const name = `${block.variant || '-'} | ${block.target} | ${block.phase}`
  const group = groups.get(name) ?? { paths: [], keys: 0, bulk: 0, longtasks: 0 }
  groups.set(name, group)
  group.keys += block.log.data.length
  group.bulk += block.main.bulkChars
  group.longtasks += block.log.longtasks.length
  for (const [data, time] of block.log.data) {
    if (data.length !== 1 || !/[a-z]/.test(data)) continue
    group.paths.push(keyPath(block, data, time))
  }
}

const format = (/** @type {number[]} */ values) =>
  values.length
    ? `${quantile(values, 0.5).toFixed(1).padStart(7)} ${quantile(values, 0.95).toFixed(1).padStart(7)} ${String(values.length).padStart(4)}`
    : '      –       –    0'
for (const [name, group] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(
    `\n== ${name}: ${group.keys} Tasten, Last ${(group.bulk / 1e6).toFixed(1)} MB, lange Aufgaben ${group.longtasks}`
  )
  console.log(`${'Abschnitt'.padEnd(48)}  Median     p95    n`)
  for (const [label, from, to] of hops) {
    const values = group.paths.filter((path) => path[from] && path[to]).map((path) => path[to] - path[from])
    if (values.length) console.log(`${label.padEnd(48)}${format(values)}`)
  }
  const helper = group.paths.filter((path) => path.mainIn)
  if (helper.length) {
    const share = (/** @type {(path: any) => boolean} */ test) => `${helper.filter(test).length}/${helper.length}`
    const slow = helper.filter((path) => path.mainIn - path.ipcIn > 30)
    console.log(
      `Tasten mit Pause/Weiter der Flut im Weg: ${share((path) => path.flow > 0)}; mit Hänger des Helfers: ${share((path) => path.helperLag > 0)}; mit Hänger des Hauptprozesses: ${share((path) => path.mainStall > 0)}`
    )
    if (slow.length)
      console.log(
        `  davon langsam (> 30 ms bis zurück im Hauptprozess): ${slow.length}; mit Pause/Weiter ${slow.filter((path) => path.flow > 0).length}, mit Hänger des Helfers ${slow.filter((path) => path.helperLag > 0).length}, des Hauptprozesses ${slow.filter((path) => path.mainStall > 0).length}`
      )
  }
}
