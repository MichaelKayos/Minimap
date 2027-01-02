/** Prüfreihenfolge je Datei. Keine Addition unabhängiger Deklarationen. */
import { rules } from './analysis.mjs'

const policy = { version: 1, commits: [10, 30], high: 4, medium: 3, rules }

// Fachliche Prüfaufträge gelten nur, solange die genannten Mitglieder noch existieren.
const reviews = new Map([
  [
    'src/main/agent-inbox/delivery-engine.ts#DeliveryEngine',
    [
      'pump tryStart suspend',
      'Teste suspend() während pump() läuft. Prüfe, ob tryStart() einen weiteren Start verhindert. Isoliere die Startentscheidung, falls mehrere Pfade dieselben Bedingungen prüfen.'
    ]
  ],
  [
    'src/main/sessions/sessions.ts#SessionSources',
    [
      'onFocus sessionCleared worktreeRootsOf',
      'Vergleiche Nutzer von onFocus und sessionCleared mit Nutzern von worktreeRootsOf. Gib reinen Beobachtern nur die benötigten Ereignisse und teste das Abmelden.'
    ]
  ],
  [
    'src/main/app/autopilot-parts.ts#AutopilotParts',
    [
      'ticketClaims accountLimits worktrees',
      'Prüfe, ob die Ticketreservierung ohne accountLimits und worktrees testbar ist. Begrenze dafür den Vertrag am Verbraucher und behalte den zentralen Zusammenbau.'
    ]
  ],
  [
    'src/main/terminal/terminal-runtime.ts#Runtime',
    [
      'flow replay settle',
      'Teste das Beenden während eines Replay. Prüfe, ob flow und replay nach settle() noch schreiben können. Bündele die Freigabe an einer Stelle.'
    ]
  ],
  [
    'src/main/workflow/watch.ts#WorkflowOfWindow',
    [
      'watchConfig watchTemplates restart',
      'Teste zwei Aufrufe von restart() hintereinander. Prüfe je ein Ereignis für watchConfig() und watchTemplates() auf doppelte Benachrichtigungen.'
    ]
  ],
  [
    'src/main/app/extension-host-parts.ts#Options',
    [
      'liveEvents localEvents quit',
      'Prüfe, welche Empfänger nur liveEvents und localEvents benötigen. Gib diesen einen Ereignisvertrag ohne quit() und teste ihre Abmeldung.'
    ]
  ],
  [
    'src/shared/session.ts#Session',
    [
      'status lastMessage recentMessages',
      'Teste einen älteren Datensatz ohne recentMessages. Prüfe, ob Statusanzeigen mit einer Projektion aus id und status auskommen, bevor du das Austauschformat änderst.'
    ]
  ],
  [
    'src/renderer/src/plugins/define.ts#RendererPlugin',
    [
      'pages dialogs panes',
      'Teste ein minimales Plugin mit pages ohne dialogs und panes. Prüfe, ob Erweiterungen je Oberfläche getrennt registriert werden können, ohne vorhandene Plugins zu ändern.'
    ]
  ],
  [
    'src/shared/workflow/model.ts#Ticket',
    [
      'markdown hash status',
      'Vergleiche Statusnutzer mit dem Markdown-Parser. Prüfe für Statusnutzer einen schmalen Lesetyp ohne markdown und hash. Sichere den Import mit einem Rundlauftest ab.'
    ]
  ]
])

function recommendation(t, findings, targets, sources, cycle) {
  const review = reviews.get(t.path + '#' + t.name)
  if (review?.[0]?.split(' ').every((key) => t.members.some((m) => m.split(/[ ?(]/)[0] === key))) return review[1]
  if (findings.includes('cycle'))
    return (
      'Verfolge ' +
      cycle.join(' → ') +
      '. Bei einem rekursiven Modell den Abbruch mit einem Blatt testen. Sonst prüfen, ob eine ID die Rückkante ersetzen kann.'
    )
  if (findings.includes('members'))
    return (
      'Vergleiche die Zugriffe auf ' +
      t.members[0].split(' ')[0] +
      ' und ' +
      t.members.at(-1).split(' ')[0] +
      '. Nutzt ein Verbraucher nur eine Teilmenge, teste ihn mit einem engeren Vertrag.'
    )
  if (findings.includes('outgoing') || findings.includes('folders'))
    return (
      'Prüfe, welche Verbraucher von ' +
      t.name +
      ' sowohl ' +
      targets[0] +
      ' als auch ' +
      targets.at(-1) +
      ' benötigen. Für getrennte Aufgaben kleinere Eingaben testen. Bei zentraler Verdrahtung die Breite begründen.'
    )
  return (
    'Teste vor einer Änderung an ' +
    t.name +
    ' die Kompatibilität mit ' +
    sources.slice(0, 3).join(', ') +
    '. Bei stabilen Basistypen genügt ein Vertragstest.'
  )
}

function checksByFile(types, analysis) {
  const byFile = new Map()
  const incoming = types.map(() => new Set())
  for (const t of types) for (const { to } of t.links) if (to !== t.id) incoming[to].add(t.id)
  const names = (ids) => Array.from(ids, (id) => types[id].name)
  for (const t of types) {
    const { findings, metrics, witness } = analysis[t.id]
    if (!findings.length) continue
    const groups = [...new Set(findings.map((k) => (k === 'folders' ? 'outgoing' : k)))]
    const targets = names(new Set(t.links.map((l) => l.to).filter((id) => id !== t.id)))
    const sources = names(incoming[t.id])
    const cycle = names(witness ?? [])
    const checks = byFile.get(t.path) ?? []
    checks.push({
      id: t.id,
      name: t.name,
      line: t.line,
      findings,
      metrics,
      groups,
      cycle,
      targets,
      sources,
      action: recommendation(t, findings, targets, sources, cycle)
    })
    byFile.set(t.path, checks)
  }
  return byFile
}
export function priorities(files, types, analysis) {
  const byFile = checksByFile(types, analysis)
  const items = []
  for (const { path, commits, fan_in } of files) {
    const checks = byFile.get(path)
    if (!checks) continue
    checks.sort((a, b) => b.groups.length - a.groups.length || a.line - b.line)
    const activity = policy.commits.filter((limit) => commits >= limit).length
    const score = activity + checks[0].groups.length
    const tier = score >= policy.high ? 'P1' : score >= policy.medium ? 'P2' : 'P3'
    items.push({ path, commits, fan_in, activity, score, tier, checks })
  }
  items.sort((a, b) => b.score - a.score || b.commits - a.commits || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { policy, items }
}
