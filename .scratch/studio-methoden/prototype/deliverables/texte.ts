// Neue Texte des Clickdummys Deliverables (M1–M23), nur Deutsch; beim Bau in den Katalog (de, en).
import type { ArtifactKind, DeliverableState, Discipline, Phase, StepState } from './model'

export const t = {
  deliverables: 'Deliverables',
  showAll: (n: number) => `Alle anzeigen (${n})`,
  newDeliverable: 'Neues Deliverable …',
  backlog: 'Deliverables',
  views: { list: 'Liste', board: 'Board' },
  byPhase: 'Nach Phase',
  allAreas: 'Alle Bereiche',
  allKinds: 'Alle Arten',
  allDisciplines: 'Alle Disziplinen',
  empty: 'Keine Deliverables',
  state: {
    described: 'beschrieben',
    working: 'in Arbeit',
    review: 'zur Prüfung',
    accepted: 'abgenommen',
    discarded: 'verworfen'
  } satisfies Record<DeliverableState, string>,
  step: { open: 'offen', working: 'in Arbeit', waiting: 'wartet auf dich', done: 'erledigt' } satisfies Record<StepState, string>,
  halt: 'Halt',
  phase: {
    discover: 'Entdecken',
    define: 'Definieren',
    design: 'Entwerfen',
    check: 'Prüfen',
    handover: 'Übergeben'
  } satisfies Record<Phase, string>,
  discipline: {
    product: 'Produkt',
    ux: 'UX',
    ui: 'UI',
    architecture: 'Architektur',
    software: 'Software'
  } satisfies Record<Discipline, string>,
  kind: {
    prototype: 'Prototyp',
    'design-system': 'Designsystem',
    'user-flow': 'User Flow',
    architecture: 'Architektur',
    decision: 'Entscheidung',
    brief: 'Brief',
    notes: 'Rückmeldungen'
  } satisfies Record<ArtifactKind, string>,
  picker: {
    title: 'Neues Deliverable',
    checkTitle: 'Prüfen mit …',
    methods: 'Methode',
    name: 'Titel',
    area: 'Bereich',
    chooseArea: 'Bereich wählen',
    purpose: 'Zweck',
    criteria: 'Abnahmekriterien',
    steps: 'Schritte',
    artifact: 'Artefakt',
    projectWide: 'projektweit',
    submit: 'Deliverable anlegen',
    cancel: 'Abbrechen'
  },
  page: {
    purpose: 'Zweck',
    steps: 'Schritte',
    criteria: 'Abnahmekriterien',
    artifacts: 'Artefakte',
    noArtifacts: 'Noch kein Artefakt',
    derived: 'Umsetzung',
    method: 'Methode',
    session: 'Session',
    agent: 'Zugewiesen an',
    noSession: 'Keine Session',
    start: 'Arbeit starten …',
    assign: 'Zuweisen an …',
    proceed: 'Weiter',
    finish: 'Ergebnis simulieren',
    accept: 'Abnehmen',
    reopen: 'Wieder öffnen',
    derive: 'Umsetzung ableiten …',
    open: 'Öffnen',
    acceptedVersion: 'Abgenommene Fassung',
    compare: 'Vergleichen',
    newer: 'Neuere Fassung',
    basisChanged: 'Grundlage geändert'
  },
  artifact: {
    basedOn: 'Basiert auf',
    basisChanged: (name: string) => `Grundlage geändert · ${name}`,
    ignore: 'Ignorieren',
    ignored: 'Ignoriert',
    undo: 'Rückgängig',
    apply: 'Übernehmen',
    invalid: 'Quelle ungültig',
    readOnly: (hash: string) => `Abgenommene Fassung · ${hash}`,
    notes: (n: number) => `Rückmeldungen (${n})`,
    newNote: 'Rückmeldung',
    target: 'Ziel',
    save: 'Speichern',
    noteState: { open: 'offen', review: 'zur Prüfung', done: 'erledigt' },
    checkWith: 'Prüfen mit …',
    changeFlow: 'Flow ändern',
    changeSequence: 'Sequenz ändern'
  },
  session: {
    title: 'Neue Session',
    prompt: 'Startauftrag',
    place: 'Ort',
    windowFolder: 'Ordner des Fensters',
    start: 'Session starten',
    cancel: 'Abbrechen'
  },
  assign: {
    title: 'Zuweisen an',
    offers: 'bietet die Methode an',
    submit: 'Zuweisen'
  },
  derive: {
    title: 'Umsetzung ableiten',
    area: 'Zielbereich',
    basis: 'Grundlage'
  },
  ticket: {
    basis: 'Grundlage',
    task: 'task'
  },
  hash: 'Hash'
}

/** Der Startauftrag einer Methode mit eingesetzten Platzhaltern (M6, M9). */
export function startPrompt(input: { method: string; id: string; title: string; steps: readonly { name: string; halt?: boolean }[]; area: string }): string {
  const steps = input.steps.map((s, i) => `${i + 1}. ${s.name}${s.halt ? ' (Halt: danach auf mich warten)' : ''}`).join('\n')
  return `Wir arbeiten am Deliverable ${input.id} „${input.title}“ nach der Methode „${input.method}“. Lies zuerst CLAUDE.md und .scratch/${input.area}/issues/${input.id.split('/')[1]}-….md.\n\nGehe die Schritte nacheinander durch und setze unter ## Schritte das Wort des aktuellen Schritts:\n${steps}\n\nSchreibe das Artefakt unter .minimap/studio/artifacts/ und trage es in references ein.`
}

export function derivePrompt(id: string, area: string): string {
  return `Das Deliverable ${id} ist abgenommen. Schneide daraus Umsetzungstickets im Bereich ${area}. Jedes Ticket bekommt die Zeile **Grundlage:** ${id}. Maßgeblich sind die abgenommenen Fassungen unter .minimap/studio/accepted/${id.replace('/', '-')}/.`
}
