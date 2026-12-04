// node a24.mjs <operations.jsonl> [vonISO] [bisISO] — Mittel/schlechtester Wert je Span, Hauptschleife, resize je Sekunde
import { readFileSync } from 'node:fs'
const [file, from, to] = process.argv.slice(2)
const lines = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
const inRange = (e) => (!from || e.at >= from) && (!to || e.at <= to)
const rows = lines.filter(inRange)
const stats = (xs) => xs.length ? { n: xs.length, mean: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1), p50: +xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)].toFixed(1), max: +Math.max(...xs).toFixed(1) } : { n: 0 }
const spans = {}
for (const e of rows.filter((e) => e.kind === 'span')) (spans[e.operation] ??= []).push(e)
for (const [name, list] of Object.entries(spans)) {
  const failed = list.filter((e) => e.failed).length
  console.log(name.padEnd(36), JSON.stringify(stats(list.map((e) => e.durationMs))), failed ? `failed ${failed}` : '')
}
const samples = rows.filter((e) => 'mainLoopP99Ms' in e)
console.log('mainLoopP99Ms'.padEnd(36), JSON.stringify(stats(samples.map((e) => e.mainLoopP99Ms))))
console.log('mainLoopMaxMs'.padEnd(36), JSON.stringify(stats(samples.map((e) => e.mainLoopMaxMs))))
const resize = spans['terminal:resize'] ?? []
if (resize.length) console.log('resize sample', JSON.stringify(resize.slice(0, 3)))
const counts = resize.map((e) => e.count ?? e.detail?.count).filter((x) => x != null)
if (counts.length) console.log('resize count je Fenster', JSON.stringify(stats(counts)))
if (samples[0]) console.log('sample keys', JSON.stringify(samples[0].processes).slice(0, 400))
