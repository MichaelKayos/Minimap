// Messpunkte für die Messung der Eingabe-Latenz (terminal/62): verändert eine Kopie von
// `out-e2e-real` (nach `npm run build:e2e`), nie den Quelltext. Der Helfer schreibt dann seine
// Zeitmarken nach `<MINIMAP_LATENZ_LOG>.helper.jsonl`, der Hauptprozess hält seine in
// `globalThis.__latHelper` für `tests/e2e/messen/eingabe-latenz.e2e.mjs`. Ohne MINIMAP_LATENZ_LOG
// tut der veränderte Bau nichts anderes. Die Kopie muss im Repository liegen (node_modules).
// Aufruf: node scripts/measure/latenz-messpunkte.mjs <Kopie von out-e2e-real>
// Messen: MINIMAP_E2E_OUT=<Kopie> MINIMAP_LATENZ_LOG=<Präfix> node tests/e2e/run.mjs --stage=latenz
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) throw new Error('Aufruf: node scripts/measure/latenz-messpunkte.mjs <Kopie von out-e2e-real>')
const chunks = join(dir, 'main', 'chunks')
const helperFile = readdirSync(chunks).find((f) => /^process-.*\.js$/.test(f))
if (!helperFile) throw new Error(`Kein Helfer unter ${chunks}`)
const helperPath = join(chunks, helperFile)
let helper = readFileSync(helperPath, 'utf8')
const mainPath = join(dir, 'main', 'index.js')
let main = readFileSync(mainPath, 'utf8')

/** @param {string} text @param {string} from @param {string} to @param {string} what */
function replaceOnce(text, from, to, what) {
  const at = text.indexOf(from)
  if (at < 0 || text.indexOf(from, at + 1) >= 0) throw new Error(`Stelle nicht oder mehrfach gefunden: ${what}`)
  return text.replace(from, to)
}

// ---- Helfer ----
const helperPrelude = `
const __LAT = process.env.MINIMAP_LATENZ_LOG;
const __now = () => performance.timeOrigin + performance.now();
const __ev = [];
if (__LAT) {
  const { appendFileSync } = createRequire(import.meta.url)('node:fs');
  let last = __now();
  setInterval(() => { const t = __now(); if (t - last > 40) __ev.push(['hlag', 0, t, t - last]); last = t; }, 10).unref?.();
  setInterval(() => { if (__ev.length) appendFileSync(__LAT + '.helper.jsonl', __ev.splice(0).map((e) => JSON.stringify(e)).join('\\n') + '\\n'); }, 300).unref?.();
}
`
helper = replaceOnce(
  helper,
  'var port = process.parentPort;',
  helperPrelude + 'var port = process.parentPort;',
  'helper port'
)
// Eingang einer Nachricht und Ende von pty.write
helper = replaceOnce(
  helper,
  'port.on("message", ({ data }) => host.handle(data));',
  `port.on("message", ({ data }) => {
    if (!__LAT) return host.handle(data);
    const t = __now();
    if (data.kind === 'write' || data.kind === 'pause' || data.kind === 'resume') __ev.push([data.kind, data.id, t, data.__t ?? 0, data.data?.length ?? 0]);
    host.handle(data);
    if (data.kind === 'write') __ev.push(['wdone', data.id, __now()]);
  });`,
  'helper message'
)
// Ausgabe aus der PTY
helper = replaceOnce(
  helper,
  'function output(id, terminal, data) {',
  `function output(id, terminal, data) {
		if (__LAT) __ev.push(['d', id, __now(), data.length, data.length < 4000 ? data : '']);`,
  'helper output'
)
// Sendung des Bündlers
helper = replaceOnce(
  helper,
  'send: (message) => port.postMessage(message),\n\t\tbatchMs',
  `send: (message) => { if (__LAT && message.kind === 'data') { const t = __now(); message.__t = t; __ev.push(['s', message.id, t, message.data.length]); } port.postMessage(message); },
		batchMs`,
  'helper send'
)
writeFileSync(helperPath, helper)

// ---- Hauptprozess ----
const mainPrelude = `
const __LATM = process.env.MINIMAP_LATENZ_LOG;
const __nowM = () => performance.timeOrigin + performance.now();
globalThis.__latHelper = [];
`
// Vor den Imports ist erlaubt: Imports werden vorgezogen.
main = main.replace(/^/, mainPrelude)
main = replaceOnce(
  main,
  'child.on("message", (message) => handleMessage(current, message));',
  `child.on("message", (message) => { if (__LATM && message.kind === 'data') globalThis.__latHelper.push(['mr', message.id, __nowM(), message.__t ?? 0, message.data.length, message.data.length < 200 ? message.data : '']); handleMessage(current, message); });`,
  'main message'
)
main = replaceOnce(
  main,
  'if (!terminal.exited) child.postMessage(message);',
  `if (!terminal.exited) { if (__LATM) { message.__t = __nowM(); globalThis.__latHelper.push(['mp', message.id, message.__t, message.kind, message.data?.length ?? 0]); } child.postMessage(message); }`,
  'main post'
)
writeFileSync(mainPath, main)
console.log('Messpunkte gesetzt:', helperPath, mainPath)
