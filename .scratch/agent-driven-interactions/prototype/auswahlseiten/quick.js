// Ausführbare Beispiele für das Kurzformat von create_interaction. Nur Beispieldaten, keine externen Aufrufe.
const exampleRequests = {
  ...engineeringExamples,
  component: {
    componentId: starterDefinition.id,
    version: starterDefinition.version,
    inputs: { subject: 'Pilotstart am Montag' }
  },
  style: {
    subject: 'Wochenbericht des Pilotteams',
    directions: [
      { id: 'studio', label: 'Studio', layout: 'dashboard', palette: 'ink', typeface: 'sans', density: 'normal' },
      { id: 'journal', label: 'Journal', layout: 'editorial', palette: 'paper', typeface: 'serif', density: 'airy' },
      { id: 'grid', label: 'Raster', layout: 'ledger', palette: 'mint', typeface: 'mono', density: 'compact' }
    ]
  },
  architecture: globalThis.c4Example,
  choice: {
    question: 'Welche Navigation soll ich einbauen?',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  budget: {
    minutes: 90,
    tasks: [
      { id: 'repro', label: 'Importfehler nachstellen', minutes: 20 },
      { id: 'fix', label: 'Parser korrigieren', minutes: 45 },
      { id: 'test', label: 'Regressionstest ergänzen', minutes: 25 },
      { id: 'docs', label: 'Dokumentation aktualisieren', minutes: 15 }
    ]
  },
  scope: { subject: 'CSV-Import' },
  sources: {
    options: [
      { id: 'pilot', label: 'pilot.csv', detail: '18 Rückmeldungen · Beispieldaten' },
      { id: 'parser', label: 'parse.ts', detail: 'Zeilen 14–19 · Parser' },
      { id: 'interview', label: 'interview.txt', detail: 'Auszug ab 00:42 · personenbezogen' }
    ]
  },
  matrix: {
    criteria: [
      { id: 'effort', label: 'Wenig Aufwand', weight: 2 },
      { id: 'safety', label: 'Geringes Risiko', weight: 4 },
      { id: 'value', label: 'Langfristiger Nutzen', weight: 3 }
    ],
    variants: [
      { id: 'patch', label: 'Sofortkorrektur', scores: [5, 2, 2] },
      { id: 'pilot', label: 'Pilot mit Testgruppe', scores: [3, 5, 3] },
      { id: 'rewrite', label: 'Parser ersetzen', scores: [1, 3, 5] }
    ]
  },
  batch: {
    items: [
      { id: 'empty', label: 'Leere Felder erhalten' },
      { id: 'dates', label: 'Datumsformat vereinheitlichen' },
      { id: 'export', label: 'Export um Semikolon ergänzen' }
    ]
  },
  bug: {
    subject: 'Ein Fehler beim Import',
    platforms: [
      { id: 'windows', label: 'Windows' },
      { id: 'mac', label: 'macOS' },
      { id: 'linux', label: 'Linux' }
    ]
  },
  handoff: { subject: 'Arbeitsstand weitergeben' },
  grilling: {
    steps: [
      {
        id: 'audience',
        question: 'Wer erhält die erste Version?',
        options: [
          { id: 'pilot', label: 'Pilotteam' },
          { id: 'all', label: 'Alle Nutzer' }
        ]
      },
      {
        id: 'duration',
        question: 'Wie lange soll der Pilot laufen?',
        when: { step: 'audience', equals: 'pilot' },
        options: [
          { id: 'week', label: 'Eine Woche' },
          { id: 'two', label: 'Zwei Wochen' }
        ]
      }
    ],
    document: { kind: 'decision_log', path: '.scratch/release/specs/entscheidungen.md' }
  },
  quiz: {
    title: 'Agentenwissen',
    items: [
      {
        id: 'count',
        question: 'Wie viele offene Entscheidungen erzeugt ein reiner Bericht?',
        options: [
          { id: 'none', label: 'Keine' },
          { id: 'one', label: 'Eine' }
        ],
        correct: ['none'],
        explanation: 'Ein Bericht ohne Entscheidungsbedarf wird nicht gezählt.'
      }
    ]
  },
  report: {
    title: 'MCP im Code prüfen',
    revision: '97a83bd4b',
    findings: [
      { id: 'server', text: 'Die Serverliste ist leer.', source: 'src/main/adapters/claude-native/request.ts:54' },
      { id: 'live', text: 'Kein Live-Test', unverified: true }
    ]
  }
}
function quickRequest(type, d) {
  if (type.startsWith('own.')) return componentRequest(getComponent(type), d)
  return { requestKey: 'example-' + type + '-1', content: { type, ...exampleRequests[type] } }
}
function dayAnswer(key, d) {
  if (getComponent(key)) return componentAnswer(getComponent(key), d).payload
  if (Object.hasOwn(engineeringExamples, key)) return engineeringData(key, d)
  const model = exampleRequests[key]
  switch (key) {
    case 'budget':
      return { minutes: Number(d.minutes), taskIds: d.order.filter((k) => d['task' + k]).map((k) => model.tasks[k].id) }
    case 'scope':
      return { include: d.scope, exclude: d.exclude, acceptance: d.goal }
    case 'sources':
      return { sourceIds: model.options.filter((_, k) => d['source' + k]).map((row) => row.id) }
    case 'matrix':
      return {
        variantId: model.variants.find((row) => row.label === d.choice).id,
        weights: model.criteria.map(({ id }, i) => ({ id, weight: Number(d['w' + i]) }))
      }
    case 'batch':
      return {
        decisions: model.items.map(({ id }, k) => ({
          id,
          action: ['accept', 'defer', 'reject'][decisions.indexOf(d['row' + k])]
        }))
      }
    case 'bug':
      return {
        platformId: model.platforms.find((row) => row.label === d.platform).id,
        steps: d.steps,
        expected: d.expected,
        actual: d.actual
      }
    case 'handoff':
      return { result: d.handoff, open: d.open, next: d.next, owner: d.owner }
  }
}
function dayExample(key, d) {
  return (
    '<details><summary>MCP-Beispiel anzeigen</summary><div class="row"><small class="grow">create_interaction · Argumente</small>' +
    btn('dayCopy', 'Argumente kopieren', 'quiet') +
    '</div>' +
    data(quickRequest(key, d)) +
    '<small>Antwort nach Bestätigung · payload</small>' +
    data(dayAnswer(key, d)) +
    '</details>'
  )
}
if (typeof document === 'undefined') globalThis.minimapExamples = { exampleRequests, quickRequest }
