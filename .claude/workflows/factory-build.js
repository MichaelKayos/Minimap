export const meta = {
  name: 'factory-build',
  description: 'Ein vertikales Paket bauen: je Ticket ein Schreiber im eigenen Worktree, ohne auf ein Review zu warten',
  phases: [{ title: 'Bauen' }],
}
/* global agent, args, log */
// Teil des Skills factory (.claude/skills/factory). Aufruf: Workflow mit name 'factory-build', sonst scriptPath. args:
//   name         Paket, wie es der Nutzer lesen soll
//   slots        Schreiber zugleich in diesem Paket
//   rules        absoluter Pfad zu writer-rules.md
//   main         absoluter Pfad des Hauptklons (für node_modules)
//   base, pr     Integrationsbranch, von dem jeder Schreiber abzweigt, und Nummer des Pull Requests
//   attribution  Zeilen am Ende jeder Commit-Nachricht
//   tickets      [{ id: '<bereich>-<NN>', file: '.scratch/<bereich>/issues/<NN>-*.md', extra?, deps?: [id], branch?, resume? }]
//                deps: nur IDs dieses Laufs, Vorgänger zuerst; was schon in base gemergt ist, gehört nicht hinein.
//                resume: Der Branch hat einen Zwischenstand und ist in keinem Worktree mehr ausgecheckt.
const REPORT = { type: 'object', required: ['branch', 'commit', 'built', 'report', 'questions'], properties: {
  branch: { type: 'string' }, commit: { type: 'string', description: 'voller SHA des letzten Commits, leer ohne Commit' },
  built: { type: 'boolean', description: 'true, wenn der Auftrag committet ist' },
  report: { type: 'string', description: 'je Kriterium oder Befund erfüllt/offen mit Beleg; gelaufene Tests mit Ergebnis; geteilte Dateien; Abweichungen; höchstens 25 Zeilen' },
  questions: { type: 'array', items: { type: 'string' } } } }
const { name, slots, rules, main, base, pr, attribution, tickets } = args
const seen = new Set()
for (const t of tickets) {
  for (const d of t.deps || []) if (!seen.has(d)) throw new Error(`${t.id}: Vorgänger ${d} steht nicht davor in tickets`)
  seen.add(t.id)
}
let free = slots
const queue = []
const acquire = () => free > 0 ? (free--, Promise.resolve()) : new Promise(r => queue.push(r))
const release = () => { const n = queue.shift(); if (n) n(); else free++ }
const done = {}
async function build(t) {
  const deps = (await Promise.all((t.deps || []).map(d => done[d]))).filter(d => d && d.built).map(d => d.branch)
  const missing = (t.deps || []).length - deps.length
  await acquire()
  try {
    const branch = t.branch || `pr-${pr}/${t.id}`
    const start = t.resume
      ? `Dein Branch ${branch} gibt es schon mit einem ungeprüften Zwischenstand deines Vorgängers: \`git switch ${branch}\` statt \`switch -c\`, dann \`git merge --no-edit ${base}\`. Lies seinen Diff gegen ${base}, übernimm, was stimmt, und bring das Ticket zu Ende.`
      : `Branch: ${branch}\nBasis: ${base}`
    const r = await agent(`Du bist Schreiber für genau einen Auftrag im Repository Minimap (Paket „${name}“). Lies zuerst ${rules} und halte dich daran.
${start}
${deps.length ? `Danach holst du die Vorgänger in deinen Branch (hier ist Merge erlaubt), einen nach dem anderen: ${deps.map(d => `git merge --no-edit ${d}`).join('; ')}` : ''}${missing ? `\nAchtung: ${missing} Vorgänger wurde nicht gebaut; baue nur, was ohne ihn geht, und sag es.` : ''}
Hauptklon: ${main}
Zeilen am Ende jeder Commit-Nachricht:
${attribution}
Ticket: ${t.file}
${t.extra || ''}
Deine Rückgabe ersetzt den Bericht aus Regel 10.`, { label: t.id, phase: 'Bauen', schema: REPORT, isolation: 'worktree' })
    log(`${t.id}: ${r && r.built ? 'gebaut' : 'NICHT gebaut'}`)
    return r ? { id: t.id, ...r } : { id: t.id, built: false }
  } catch (e) { return { id: t.id, built: false, error: e.message } } finally { release() }
}
for (const t of tickets) done[t.id] = build(t)
return await Promise.all(tickets.map(t => done[t.id]))
