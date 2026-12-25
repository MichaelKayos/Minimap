export const meta = {
  name: 'factory-review',
  description: 'Ein fertiges Paket prüfen, neben der Entwicklung: zwei Blickwinkel, dann eine Gegenprüfung der Befunde',
  phases: [{ title: 'Prüfen' }, { title: 'Gegenprüfen' }],
}
/* global agent, args, parallel */
// Teil des Skills factory (.claude/skills/factory). Aufruf: Workflow mit name 'factory-review', sonst scriptPath. args:
//   name      Paket
//   repo      absoluter Pfad des Klons
//   tree      eigener Arbeitsbaum auf dem Stand des Pakets, node_modules verlinkt; dort dürfen Prüfer Tests fahren
//   scratch   eigener Ordner für Probedateien außerhalb des Repositorys
//   deviations  Zeilen, die ein Schreiber leicht falsch baut (aus Bauauftrag oder Plan), sonst leer
//   tickets   [{ id: '<bereich>/<NN>', merges: ['<Merge-Commit>', …], file: '.scratch/<bereich>/issues/<NN>-*.md' }]
//   Rückgabe: Mit Einträgen in failed oder ohne Gegenprüfung ist das Paket nicht frei. severity ist die gegengeprüfte Stufe.
//   notes     Plan mit Nummern der Entscheidungen, Hinweise des Schreibers, bekannte Grenzen der Maschine
const FINDINGS = { type: 'object', required: ['findings', 'criteria'], properties: {
  findings: { type: 'array', items: { type: 'object', required: ['ticket', 'severity', 'place', 'problem', 'fix'], properties: {
    ticket: { type: 'string' }, severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, place: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' } } } },
  criteria: { type: 'array', items: { type: 'object', required: ['ticket', 'criterion', 'verdict', 'evidence'], properties: {
    ticket: { type: 'string' }, criterion: { type: 'string' }, verdict: { type: 'string', enum: ['belegt', 'teilweise', 'nicht belegt'] }, evidence: { type: 'string' } } } } } }
const VERDICTS = { type: 'object', required: ['verdicts'], properties: { verdicts: { type: 'array', items: { type: 'object', required: ['index', 'real', 'reproduced', 'severity', 'why'], properties: {
  index: { type: 'integer' }, real: { type: 'boolean' }, reproduced: { type: 'boolean', description: 'nachgestellt, nicht nur gelesen' }, severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, why: { type: 'string' } } } } } }
const { name, repo, tree, scratch, deviations, tickets, notes } = args
const list = tickets.map(t => `- ${t.id}: Diff ${t.merges.map(m => `\`git diff ${m}^1 ${m}\``).join(', dann ')}, Ticket ${t.file} auf ${t.merges.at(-1)}`).join('\n')
const common = `Nur lesen im Repository ${repo}: keine Datei ändern, nichts committen, keinen Branch wechseln. Dateien eines Stands liest du mit git show <commit>:<pfad>. Du hast keins dieser Tickets gebaut. Probedateien legst du nur in einem eigenen neuen Ordner unter ${scratch} an, nie im Repository.${tree ? ` Zum Nachstellen gibt es den Arbeitsbaum ${tree}: Dort darfst du einzelne Testdateien fahren (npx vitest run --maxWorkers=1 <datei>) und nichts ändern. Verboten sind npm run check, check:fast, build, E2E und npm install, sonst laufen mehrere schwere Läufe zugleich.` : ''}
Paket „${name}“:
${list}
${notes || ''}
P0: Datenverlust, Sicherheit, zweiter Schreiber, kaputtes Verhalten. P1: verfehltes Kriterium, Verstoß gegen Entscheidung, Anforderung oder Regel. P2: Rest, der sich lohnt. Nur Befunde mit Stelle und Beleg. Fehlende Haken, CI, check:fast, E2E und quality:change sind kein Befund, sie laufen später.`
const LENSES = [
  ['waechter', `Wächter des Plans: Prüfe jedes Abnahmekriterium jedes Tickets einzeln am Code (criteria), dazu die Entscheidungen und Anforderungen, die die Tickets nennen (per grep nach Nummer im verlinkten Plan) und docs/architecture.md.${deviations ? ` Prüfe auch jede dieser Zeilen, die ein Schreiber leicht falsch baut: ${deviations}` : ''} Achte auf gelockerte Regeln, verlängerte Erlaubnislisten, geänderte expect-Zeilen.`],
  ['verhalten', 'Fehlersuche: Versuche, das Paket kaputt zu machen. Wettläufe, Abbruch und Neustart, Fehlerpfade, leere, riesige und fremde Daten (auch Eingaben, an denen die Laufzeit überlinear wächst), Windows und macOS, vergessene Importeure und Mocks, Sicherheit an jeder Grenze, Tests, die ihr Kriterium nicht wirklich belegen, Schnittstellen zwischen den Tickets des Pakets. criteria darf leer bleiben.'],
]
const reviews = await parallel(LENSES.map(([key, text]) => () => agent(`${text}\n${common}`, { label: key, phase: 'Prüfen', schema: FINDINGS })))
const findings = reviews.filter(Boolean).flatMap(r => r.findings)
const failed = LENSES.filter((_, i) => !reviews[i]).map(l => l[0])
let verdicts = []
if (findings.length) {
  const v = await agent(`Gegenprüfung: Versuche jeden Befund am Code zu widerlegen. Einen doppelten markierst du beim späteren Index als real=false mit Verweis. Gib je Index ein Urteil und die berechtigte Stufe.\n${common}\nBefunde: ${JSON.stringify(findings.map((f, index) => ({ index, ...f })))}`, { label: 'gegenprüfung', phase: 'Gegenprüfen', schema: VERDICTS })
  verdicts = v ? v.verdicts : []
}
const judged = findings.map((f, i) => ({ ...f, verdict: verdicts.find(v => v.index === i) || null }))
return { name, failed,
  confirmed: judged.filter(f => !f.verdict || f.verdict.real).map(f => ({ ...f, severity: f.verdict ? f.verdict.severity : f.severity, verdict: f.verdict || 'nicht gegengeprüft' })),
  refuted: judged.filter(f => f.verdict && !f.verdict.real).map(f => ({ place: f.place, problem: f.problem, why: f.verdict.why })),
  criteria: reviews.filter(Boolean).flatMap(r => r.criteria) }
