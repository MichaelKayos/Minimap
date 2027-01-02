/** Bündelt Modell, Darstellung und Whiteboard-Export zu einer offline nutzbaren HTML-Datei. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { archive, history, snapshot } from './history.mjs'
import { spawnSync } from 'node:child_process'
import { suite } from './suite.mjs'
import { deliveryMetrics } from '../../src/shared/agent-inbox/delivery-metrics.ts'
import { loadMeasurements, mergeMeasurements, operations } from './operations.mjs'
import { facts } from './facts.mjs'
import { architecture } from './architecture.mjs'
import { journalPath, replayJournal } from './journal.mjs'
import { evaluatePairs } from './decisions.mjs'
import { similarity } from './similarity.mjs'
import { network } from './network.mjs'
import { graph } from './graph.mjs'
import { analyze, rules } from './analysis.mjs'
import { board } from './board.mjs'

const journal = process.argv[2] === '--journal'
if (journal && !process.argv[3] && !existsSync(journalPath()))
  throw Error(
    'Kein Journal für diesen Projektpfad im Minimap-Profil. Alternativ npm run inspector:journal -- /pfad/zur/umgebung.jsonl [Ausgabeordner]'
  )
const replay = journal ? await replayJournal(process.argv[3] ?? journalPath()) : null
const briefing = process.argv[2] === '--briefing'
const inspector = journal || briefing || process.argv[2] === '--inspector'
const output = process.argv[journal ? 4 : inspector ? 3 : 2] ?? (inspector ? 'Inspector' : 'Whiteboards')
const contracts = []
const types = graph(contracts)
if (!types.length) {
  console.error('Keine Typen gefunden. Bitte im Projektstamm mit src/ und tsconfig.base.json starten.')
  process.exit(1)
}
const analysis = analyze(types)
const comparison = similarity(contracts)
const report = {
  version: 1,
  rules,
  analysis,
  similarity: evaluatePairs(comparison, types, analysis)
}
console.log(analysis.filter((a) => a.findings.length).length, 'Typen mit Hinweisen')
for (const rule of rules) console.log(rule.name, analysis.filter((a) => a.findings.includes(rule.key)).length)
const measurementFile = join(output, 'Messung.json')
const evidence = existsSync(measurementFile) ? JSON.parse(readFileSync(measurementFile, 'utf8')) : null
const head = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim()
const runtime = process.env.INSPECTOR_DELIVERY
const model = snapshot(types, report)
const measurements = mergeMeasurements([
  ...(replay?.samples ?? []),
  ...loadMeasurements(join(output, 'Agentenbetrieb'), runtime, model.created)
])
const state = {
  ...model,
  suite: suite(),
  architecture: architecture(),
  evidence,
  head,
  facts: {
    ...facts(output, types, analysis),
    journal: replay ? { delayed: replay.delayed, partial: replay.partial, days: replay.samples.length } : null,
    measurements,
    operations: measurements[0] ?? null
  }
}
const directory = join(output, 'Snapshots')
mkdirSync(output, { recursive: true })
if (inspector) mkdirSync(directory, { recursive: true })
const timeline = inspector ? history(directory, state) : undefined
if (timeline?.skipped.length) console.warn('Übersprungene Stände:', timeline.skipped)
const data = JSON.stringify({ state, timeline }).replaceAll('<', '\\u003c')
const template = readFileSync(new URL('model.html', import.meta.url), 'utf8')
const source = readFileSync(new URL('board.mjs', import.meta.url), 'utf8').replace(
  'export function board',
  'function board'
)
const html = template
  .replace('/*NETWORK*/', () => network.toString())
  .replace('/*OPERATIONS*/', () =>
    [deliveryMetrics, operations, mergeMeasurements].map((fn) => fn.toString()).join('\n')
  )
  .replace('/*BOARD*/', () => source)
  .replace('TYPE_MODEL_DATA', () => data)
if (inspector) console.log(archive(directory, state))
function save(name, extension, content) {
  let path = join(output, name + extension)
  for (let n = 2; existsSync(path); n++) path = join(output, name + ' ' + n + extension)
  writeFileSync(path, content, { flag: 'wx' })
  console.log(path)
}
save(inspector ? 'Typinspektor' : 'Typenmodell', '.html', html)
if (!inspector)
  for (const name of ['WorkflowSnapshot', 'ConnectionScope']) {
    const type = types.find((t) => t.name === name)
    if (type) save(name, '.canvas', JSON.stringify(board(types, type.id), null, 2))
  }
console.log(
  types.length,
  'Deklarationen,',
  types.reduce((sum, t) => sum + t.links.length, 0),
  'Bezüge'
)

if (briefing) {
  const { renderBriefing } = await import('./briefing.mjs')
  const stamp = state.created.replaceAll(':', '-')
  const { priorities, measured } = state.facts
  if (priorities)
    save(
      'Pruefauftraege-' + stamp,
      '.json',
      JSON.stringify(
        { created: state.created, head, measurement: measured.stamp, commit: measured.commit, ...priorities },
        null,
        2
      )
    )
  else console.warn('Keine Wartungsmessung. npm run inspector:briefing:refresh ergänzt die Prüfaufträge.')
  const pdf = await renderBriefing(html)
  if (pdf) save('Briefing-' + stamp, '.pdf', pdf)
}
