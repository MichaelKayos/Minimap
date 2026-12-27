import { decide, THRESHOLDS, type PageElement } from '@src/shared/studio/reanchor'

export interface Rule {
  auto: number
  gap: number
  suggest: number
  confirm: boolean
}

export const builtin: Readonly<Rule> = Object.freeze({ ...THRESHOLDS, confirm: false })
export const probes = [
  { top: 95, second: 64, keyed: true },
  { top: 95, second: 66, keyed: true },
  { top: 89, second: 48, keyed: true },
  { top: 60, second: 45, keyed: false },
  { top: 44, second: 23, keyed: false }
]
export interface Probe {
  top: number
  second: number
  keyed: boolean
}
const element: PageElement = {
  backendNodeId: 1,
  tag: 'button',
  role: 'button',
  name: '+ Neu',
  ancestors: [],
  classes: [],
  path: []
}

// Das Original ruft die Produktregel auf. Die Kopie interpretiert die im Graphen geänderten Werte.
export function evaluate({ top, second, keyed }: Probe, copy?: Rule): ReturnType<typeof decide> {
  if (!copy)
    return decide([
      { element, score: top, keyed, flags: [] },
      { element: { ...element, backendNodeId: 2 }, score: second, keyed: false, flags: [] }
    ])
  if (top < copy.suggest) return 'missing'
  if (keyed && top >= copy.auto && top - second >= copy.gap) return copy.confirm ? 'suggested' : 'attached'
  if (second >= copy.suggest && top - second < copy.gap) return 'ambiguous'
  return 'suggested'
}

export function graphTexts(language: string) {
  const l = (de: string, en: string) => (language === 'en' ? en : de)
  return {
    title: l('Ziel zuordnen', 'Match target'),
    original: l('Eingebaut', 'Built-in'),
    copy: l('Kopie erstellen', 'Create copy'),
    draft: l('Meine Kopie', 'My copy'),
    reset: l('Zurücksetzen', 'Reset'),
    undo: l('Rückgängig', 'Undo'),
    name: l('Kandidaten', 'Candidates'),
    scores: l('Punktwerte', 'Scores'),
    rule: l('Schwellenwerte', 'Thresholds'),
    best: l('Bester Treffer', 'Best match'),
    safe: l('Sicherer Treffer', 'Confident match'),
    other: l('Sonst', 'Otherwise'),
    points: l('Punkte', 'Points'),
    gap: l('Abstand', 'Gap'),
    auto: l('Automatisch ab', 'Auto-match at'),
    suggest: l('Vorschlag ab', 'Suggest at'),
    key: l('Gültiger Schlüssel', 'Valid key'),
    confirm: l('Auch sichere Treffer bestätigen lassen', 'Require confirmation for confident matches'),
    active: l('Aktiv', 'Active'),
    inactive: l('Inaktiv', 'Inactive'),
    compare: l('Direktvergleich', 'Live comparison'),
    preview: l('Vorschau · nur lokal', 'Preview · local only'),
    tests: l('Weitere Fälle ausprobieren', 'Try other cases'),
    delta: l('Ergebnis geändert', 'Result changed'),
    equal: l('Gleiches Ergebnis', 'Same result'),
    missing: l('Unter der Vorschlagsschwelle fehlt das Ziel.', 'Below the suggestion threshold the target is missing.'),
    ambiguous: l(
      'Beide Treffer erreichen die Vorschlagsschwelle. Der Abstand ist zu klein.',
      'Both candidates qualify. The gap is too small.'
    ),
    attached: l(
      'Schlüssel, Punktwert und Abstand reichen für eine automatische Zuordnung.',
      'Key, score and gap allow automatic matching.'
    ),
    suggested: l('Der Treffer braucht eine Bestätigung.', 'This match needs confirmation.'),
    example: l('Testdaten', 'Test input'),
    originalOnly: l('Original schreibgeschützt', 'Original is read-only'),
    graphLabel: l('Regelgraph mit fünf Bausteinen', 'Rule graph with five blocks'),
    changed: l('Abweichungen', 'Differences'),
    yes: l('Ja', 'Yes'),
    no: l('Nein', 'No'),
    threshold: l('Mindestabstand', 'Minimum gap'),
    route: l('Entscheidungsweg', 'Decision path'),
    compareTitle: l('Auswirkung auf die Markierung', 'Effect on the annotation')
  }
}
