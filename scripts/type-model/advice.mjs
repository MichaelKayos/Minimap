/** Liest archivierte Typentscheidungen ohne neuen Build oder Schreibzugriff. */
import { comparePairs } from './compare-pairs.mjs'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
const { values: args } = parseArgs({
  options: {
    file: { type: 'string' },
    compare: { type: 'string' },
    query: { type: 'string', default: '' },
    decision: { type: 'string' },
    priority: { type: 'string' },
    group: { type: 'string' },
    json: { type: 'boolean' }
  }
})
function latest() {
  const directory = 'Inspector/Snapshots'
  const file = readdirSync(directory)
    .filter((name) => /^Typen-.*\.json$/.test(name))
    .sort()
    .at(-1)
  if (!file) throw Error('Kein Snapshot. npm run inspector oder --file verwenden.')
  return join(directory, file)
}
function read(file) {
  const { created, head, types, report } = JSON.parse(readFileSync(file, 'utf8'))
  if (report?.similarity?.policy !== 1)
    throw Error('Typentscheidungen fehlen in ' + file + '. Bitte aktuellen Inspector verwenden.')
  const locate = (id) => {
    const { path, name, line } = types[id]
    return { path, name, line }
  }
  const pairs = report.similarity.pairs.map((p) => ({ ...p, left: locate(p.left), right: locate(p.right) }))
  return {
    created,
    head,
    policy: report.similarity.policy,
    minimum: report.similarity.minimum,
    threshold: report.similarity.threshold,
    pairs
  }
}
const current = read(args.file ?? latest())
const previous = args.compare ? read(args.compare) : null
const { pairs, removed } = comparePairs(current, previous, args)

const summary = {
  created: current.created,
  head: current.head,
  comparedTo: previous?.created,
  families: new Set(pairs.map((p) => p.group)).size,
  total: pairs.length,
  exact: pairs.filter((p) => p.score === 1).length,
  removed: removed.length
}
for (const label of ['merge', 'core', 'review', 'keep'])
  summary[label] = pairs.filter((p) => p.decision === label).length
if (args.json) console.log(JSON.stringify({ ...current, summary, pairs, removed }))
else {
  console.log(JSON.stringify(summary))
  const display = (t) => t.path + ':' + t.line + '#' + t.name
  for (const p of pairs)
    console.log(
      [
        p.priority,
        p.label,
        p.family,
        p.group,
        p.change,
        p.common.length + '/' + p.union,
        display(p.left),
        display(p.right),
        'Eingehende Typbezüge ' + p.incoming.join('/'),
        p.action
      ]
        .filter(Boolean)
        .join(' · ')
    )
  for (const p of removed) console.log('Entfallen · ' + display(p.left) + ' ↔ ' + display(p.right))
}
