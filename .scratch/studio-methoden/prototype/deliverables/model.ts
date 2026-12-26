/**
 * Daten und Abläufe des Clickdummys Deliverables (studio-methoden/02, M1–M23): Methoden, Deliverables,
 * Artefakte und Sessions eines erfundenen Kundenportals im Rahmen dieses Repos. Schreibzugriffe gehen
 * ins Protokoll des Panels; gespeichert wird nichts.
 */
import { inject, reactive, type InjectionKey } from 'vue'
import type { SessionStatus } from '@src/shared/session'

export type Phase = 'discover' | 'define' | 'design' | 'check' | 'handover'
export type Discipline = 'product' | 'ux' | 'ui' | 'architecture' | 'software'
export type ArtifactKind = 'prototype' | 'design-system' | 'user-flow' | 'architecture' | 'decision' | 'brief' | 'notes'
export type DeliverableState = 'described' | 'working' | 'review' | 'accepted' | 'discarded'
export type StepState = 'open' | 'working' | 'waiting' | 'done'

export const phases: readonly Phase[] = ['discover', 'define', 'design', 'check', 'handover']
export const disciplines: readonly Discipline[] = ['product', 'ux', 'ui', 'architecture', 'software']
export const stateOrder: readonly DeliverableState[] = ['review', 'working', 'described', 'accepted', 'discarded']

export interface Method {
  id: string
  name: string
  purpose: string
  phase: Phase
  discipline: Discipline
  kind: ArtifactKind
  steps: readonly { name: string; halt?: boolean }[]
  criteria: readonly string[]
  /** Agenten, denen die Methode angeboten ist (M9). */
  offeredBy: readonly string[]
  /** Ob das Deliverable projektweit ist und in `project_area` gehört (M12). */
  projectWide?: boolean
}

export interface Session {
  title: string
  status: SessionStatus
}

export interface Step {
  name: string
  halt?: boolean
  state: StepState
}

export interface Deliverable {
  /** `<bereich>/<NN>` wie am Board. */
  id: string
  area: string
  title: string
  purpose: string
  method: string
  state: DeliverableState
  steps: Step[]
  criteria: { text: string; done: boolean }[]
  artifacts: string[]
  session?: Session
  agent?: string
  /** `**Abgenommen:**` je Artefakt (M21, M14). */
  accepted?: { artifact: string; hash: string }[]
  /** Umsetzungstickets mit `**Grundlage:**` (M22). */
  derived?: string[]
}

export interface SequenceMessage {
  id: string
  from: string
  to: string
  label: string
  reply?: boolean
  added?: boolean
}

export interface Artifact {
  id: string
  name: string
  kind: ArtifactKind
  path: string
  /** `based_on` mit dem gemerkten Stand (M13, M15). */
  basedOn: { id: string; changed: boolean }[]
  participants?: string[]
  messages?: SequenceMessage[]
  sections?: { id: string; heading: string; text: string }[]
}

export interface Note {
  id: string
  artifact: string
  target: string
  text: string
  state: 'open' | 'review' | 'done'
}

export type Dialog =
  | { kind: 'method'; area?: string | undefined; artifact?: string | undefined }
  | { kind: 'session'; deliverable: string }
  | { kind: 'assign'; deliverable: string }
  | { kind: 'derive'; deliverable: string }

/** Tab-IDs: `backlog`, `d:<deliverable>`, `a:<artefakt>`, `v:<artefakt>` (abgenommene Fassung), `t:<ticket>`. */
export type TabId = string

export interface Options {
  load: boolean
  invalid: boolean
  empty: boolean
  long: boolean
  noProjectArea: boolean
}

export const agents = ['Alex', 'Robin', 'Sam'] as const

const sequenceMethod = 'sequenz'

export const methods: readonly Method[] = [
  m('brief', 'Feature-Brief', 'Problem, Zielgruppe und Erfolg eines Features', 'define', 'product', 'brief', ['Problem', 'Ziele und Messgrößen', 'Abgrenzung'], ['Problem in einem Satz', 'Messgröße mit Ausgangswert'], ['Alex']),
  m('annahmen', 'Annahmenlandkarte', 'Riskante Annahmen sammeln und ordnen', 'discover', 'product', 'brief', ['Annahmen sammeln', 'Nach Risiko ordnen'], ['Jede Annahme mit Testidee'], ['Alex']),
  m('variante', 'Variantenentscheidung', 'Zwischen Varianten mit Begründung wählen', 'handover', 'product', 'decision', ['Varianten', 'Vergleich', 'Entscheidung', { name: 'Freigabe', halt: true }], ['Begründung nennt verworfene Varianten'], ['Alex', 'Robin']),
  m('flow', 'User Flow mit Fehlerpfaden', 'Ziel, Schritte, Entscheidungen und Fehlerpfade', 'design', 'ux', 'user-flow', ['Ziel und Einstieg', 'Hauptweg', 'Fehlerpfade'], ['Jede Entscheidung hat benannte Ausgänge'], ['Robin']),
  m('heuristik', 'Heuristik-Review', 'Ein Artefakt gegen Usability-Heuristiken prüfen', 'check', 'ux', 'notes', ['Durchgang', 'Befunde gewichten'], ['Jeder Befund nennt Stelle und Heuristik'], ['Robin']),
  m('testplan', 'Usability-Testplan', 'Aufgaben, Teilnehmende und Erfolgskriterien', 'check', 'ux', 'brief', ['Fragen', 'Aufgaben', 'Auswertung'], ['Aufgaben ohne Lösungshinweis'], ['Robin']),
  m('clickdummy', 'Clickdummy', 'Klickbarer Entwurf als HTML-Datei', 'design', 'ui', 'prototype', ['Bildschirm klären', 'Entwurf'], ['Öffnet ohne Netz'], ['Sam']),
  m('designsystem', 'Designsystem ableiten', 'Tokens und Komponenten aus dem Projekt', 'design', 'ui', 'design-system', ['Bestand lesen', 'DESIGN.md', 'Musterseite'], ['Musterseite zeigt jede Komponente'], ['Sam']),
  m('a11y', 'Barrierefreiheitsprüfung', 'Kontrast, Tastatur und Beschriftungen prüfen', 'check', 'ui', 'notes', ['Durchgang', 'Befunde gewichten'], ['Jeder Befund nennt Stelle und Kriterium'], ['Sam']),
  m('kontext', 'Kontextsicht', 'System, Nutzer und Nachbarsysteme', 'discover', 'architecture', 'architecture', ['Akteure', 'Nachbarsysteme', 'Schnittstellen'], ['Jede Schnittstelle mit Richtung'], ['Robin'], true),
  m(sequenceMethod, 'Sequenz zu einem Flow', 'Nachrichten zwischen Systemen für einen User Flow', 'design', 'architecture', 'architecture', ['Beteiligte aus dem Flow', 'Hauptweg', { name: 'Fehlerpfade', halt: true }, 'Abgleich mit dem Flow'], ['Jeder Schritt des Flows hat eine Nachricht', 'Fehlerpfade enden mit einer Antwort an den Nutzer'], ['Robin']),
  m('adr', 'ADR mit Alternativen', 'Entscheidung mit Alternativen und Folgen', 'handover', 'architecture', 'decision', ['Kontext', 'Alternativen', { name: 'Entscheidung', halt: true }, 'Folgen'], ['Mindestens zwei Alternativen'], ['Robin']),
  m('domaene', 'Domänenmodell', 'Begriffe, Entitäten und Beziehungen', 'define', 'software', 'architecture', ['Begriffe', 'Entitäten', 'Beziehungen'], ['Jeder Begriff steht im Glossar'], ['Robin'], true),
  m('module', 'Modulgrenzen', 'Module, Abhängigkeiten und Schnittstellen', 'design', 'software', 'architecture', ['Module', 'Abhängigkeiten', 'Schnittstellen'], ['Keine zyklische Abhängigkeit'], ['Robin']),
  m('teststrategie', 'Teststrategie', 'Was auf welcher Ebene geprüft wird', 'define', 'software', 'brief', ['Risiken', 'Ebenen', 'Werkzeuge'], ['Jedes Risiko hat eine Prüfebene'], ['Robin'])
]

function m(
  id: string,
  name: string,
  purpose: string,
  phase: Phase,
  discipline: Discipline,
  kind: ArtifactKind,
  steps: (string | { name: string; halt?: boolean })[],
  criteria: string[],
  offeredBy: string[],
  projectWide = false
): Method {
  return {
    id,
    name,
    purpose,
    phase,
    discipline,
    kind,
    steps: steps.map((step) => (typeof step === 'string' ? { name: step } : step)),
    criteria,
    offeredBy,
    projectWide
  }
}

export function method(id: string): Method {
  return methods.find((x) => x.id === id) ?? methods[0]!
}

function steps(methodId: string, done: number, current?: StepState): Step[] {
  return method(methodId).steps.map((step, i) => ({
    ...step,
    state: i < done ? 'done' : i === done && current ? current : 'open'
  }))
}

function criteria(methodId: string, done = false): { text: string; done: boolean }[] {
  return method(methodId).criteria.map((text) => ({ text, done }))
}

const flowMessages = (): SequenceMessage[] => [
  { id: 'm-bestellen', from: 'Kunde', to: 'Portal', label: 'Bestellung absenden' },
  { id: 'm-reservieren', from: 'Portal', to: 'Bestellsystem', label: 'Ware reservieren' },
  { id: 'm-zahlen', from: 'Portal', to: 'Zahlungsdienst', label: 'Zahlung autorisieren' },
  { id: 'm-abgelehnt', from: 'Zahlungsdienst', to: 'Portal', label: 'Abgelehnt: Karte gesperrt', reply: true },
  { id: 'm-freigeben', from: 'Portal', to: 'Bestellsystem', label: 'Reservierung freigeben' },
  { id: 'm-hinweis', from: 'Portal', to: 'Kunde', label: 'Zahlung fehlgeschlagen, andere Zahlart wählen', reply: true }
]

function seedArtifacts(): Artifact[] {
  return [
    {
      id: 'af-flow',
      name: 'Checkout',
      kind: 'user-flow',
      path: '.minimap/studio/artifacts/af-01jfz2checkout.md',
      basedOn: [],
      sections: [
        { id: 'ziel', heading: 'Ziel', text: 'Eine Bestellung bezahlen oder mit anderer Zahlart fortsetzen.' },
        { id: 'fehler', heading: 'Fehlerpfade', text: 'Zahlung abgelehnt, Ware nicht mehr verfügbar.' }
      ]
    },
    {
      id: 'af-seq',
      name: 'Checkout: Zahlungsfehler',
      kind: 'architecture',
      path: '.minimap/studio/artifacts/af-01jfz3sequenz.md',
      basedOn: [{ id: 'af-flow', changed: false }],
      participants: ['Kunde', 'Portal', 'Zahlungsdienst', 'Bestellsystem'],
      messages: flowMessages()
    },
    {
      id: 'af-kontext',
      name: 'Kontextsicht Kundenportal',
      kind: 'architecture',
      path: '.minimap/studio/artifacts/af-01jfwkontext.md',
      basedOn: []
    },
    { id: 'af-brief', name: 'Rechnungen als PDF', kind: 'brief', path: '.minimap/studio/artifacts/af-01jfz5rechnung.md', basedOn: [] },
    { id: 'pr-uebersicht', name: 'Bestellübersicht', kind: 'prototype', path: '.scratch/kundenportal/prototype/uebersicht/clickdummy.html', basedOn: [] }
  ]
}

function seedDeliverables(o: Options): Deliverable[] {
  if (o.empty) return []
  const long = o.long ? ' mit abgelehnter Zahlung, gesperrter Karte, abgelaufener Reservierung und erneutem Versuch' : ''
  const list: Deliverable[] = [
    {
      id: 'kundenportal/07',
      area: 'kundenportal',
      title: `Sequenz Checkout: Zahlungsfehler${long}`,
      purpose: 'Zeigen, welche Systeme bei einer abgelehnten Zahlung was tun, bevor das Bestellsystem umgebaut wird.',
      method: sequenceMethod,
      state: 'working',
      steps: steps(sequenceMethod, 2, 'waiting'),
      criteria: criteria(sequenceMethod),
      artifacts: ['af-seq'],
      session: { title: 'Sequenz Zahlungsfehler', status: 'needs-you' },
      agent: 'Robin'
    },
    {
      id: 'kundenportal/05',
      area: 'kundenportal',
      title: 'User Flow Checkout mit Fehlerpfaden',
      purpose: 'Den Checkout mit allen Fehlerpfaden festlegen.',
      method: 'flow',
      state: 'accepted',
      steps: steps('flow', 3),
      criteria: criteria('flow', true),
      artifacts: ['af-flow'],
      session: { title: 'Flow Checkout', status: 'ended' },
      accepted: [{ artifact: 'af-flow', hash: '3f9a1c' }]
    },
    {
      id: 'kundenportal/06',
      area: 'kundenportal',
      title: 'Heuristik-Review Bestellübersicht',
      purpose: 'Bedienprobleme der Bestellübersicht vor dem Bau finden.',
      method: 'heuristik',
      state: 'review',
      steps: steps('heuristik', 2),
      criteria: criteria('heuristik', true),
      artifacts: ['pr-uebersicht'],
      session: { title: 'Review Bestellübersicht', status: 'free' }
    },
    {
      id: 'kundenportal/04',
      area: 'kundenportal',
      title: 'Feature-Brief Rechnungen als PDF',
      purpose: 'Klären, wofür Kunden Rechnungen herunterladen.',
      method: 'brief',
      state: 'working',
      steps: steps('brief', 1, 'working'),
      criteria: criteria('brief'),
      artifacts: ['af-brief'],
      session: { title: 'Brief Rechnungen', status: 'running' }
    },
    {
      id: 'kundenportal/08',
      area: 'kundenportal',
      title: 'ADR Zahlungsanbieter',
      purpose: 'Zwischen zwei Zahlungsanbietern entscheiden.',
      method: 'adr',
      state: 'described',
      steps: steps('adr', 0),
      criteria: criteria('adr'),
      artifacts: []
    },
    {
      id: 'architecture/03',
      area: 'architecture',
      title: 'Kontextsicht Kundenportal',
      purpose: 'Nachbarsysteme und Schnittstellen des Portals.',
      method: 'kontext',
      state: 'accepted',
      steps: steps('kontext', 3),
      criteria: criteria('kontext', true),
      artifacts: ['af-kontext'],
      accepted: [{ artifact: 'af-kontext', hash: 'b27e04' }]
    },
    {
      id: 'kundenportal/03',
      area: 'kundenportal',
      title: 'Clickdummy Warenkorb teilen',
      purpose: 'Teilen eines Warenkorbs ausprobieren.',
      method: 'clickdummy',
      state: 'discarded',
      steps: steps('clickdummy', 0),
      criteria: criteria('clickdummy'),
      artifacts: []
    }
  ]
  if (o.load) {
    for (let i = 10; i < 50; i++) {
      const x = methods[i % methods.length]!
      const state = stateOrder[i % stateOrder.length]!
      list.push({
        id: `${i % 3 ? 'kundenportal' : 'architecture'}/${i}`,
        area: i % 3 ? 'kundenportal' : 'architecture',
        title: `${x.name} ${i}`,
        purpose: x.purpose,
        method: x.id,
        state,
        steps: steps(x.id, state === 'accepted' ? x.steps.length : 0, state === 'working' ? 'working' : undefined),
        criteria: criteria(x.id, state === 'accepted'),
        artifacts: []
      })
    }
  }
  return list
}

export function createModel(options: Options, record: (entry: { channel: string; payload: unknown; path?: string }) => void) {
  const fresh = () => ({
    deliverables: seedDeliverables(options),
    artifacts: seedArtifacts(),
    notes: [{ id: 'an-1', artifact: 'af-seq', target: 'm-zahlen', text: 'Zeitüberschreitung fehlt: was sieht der Kunde nach 30 s?', state: 'open' }] as Note[],
    tabs: ['backlog'] as TabId[],
    active: 'backlog' as TabId,
    dialog: null as Dialog | null,
    view: 'list' as 'list' | 'board',
    byPhase: false,
    area: '' as string,
    kind: '' as ArtifactKind | '',
    discipline: '' as Discipline | '',
    selectedTarget: null as string | null,
    /** „Ignorieren“ der Grundlage: rückgängig, bis der Tab verlassen wird (wie D30). */
    ignored: null as string | null,
    projectArea: options.noProjectArea ? null : 'architecture',
    invalid: options.invalid,
    sectionOpen: true,
    /** Kopien der abgenommenen Fassungen (M14), je Artefakt. */
    snapshots: {} as Record<string, SequenceMessage[]>
  })
  const state = reactive(fresh())
  /** Jeder Zustand des Clickdummys beginnt beim selben Stand. */
  const reset = () => Object.assign(state, fresh())

  const write = (channel: string, payload: unknown, path?: string) =>
    record(path === undefined ? { channel: `${channel} (Entwurf)`, payload } : { channel: `${channel} (Entwurf)`, payload, path })

  const deliverable = (id: string | undefined) => state.deliverables.find((x) => x.id === id)
  const artifact = (id: string | undefined) => state.artifacts.find((x) => x.id === id)

  function open(tab: TabId): void {
    if (state.active !== tab) state.ignored = null
    if (!state.tabs.includes(tab)) state.tabs.push(tab)
    state.active = tab
  }

  function closeTab(tab: TabId): void {
    state.tabs = state.tabs.filter((x) => x !== tab)
    if (state.active === tab) state.active = state.tabs.at(-1) ?? 'backlog'
    if (state.tabs.length === 0) open('backlog')
  }

  function nextNumber(area: string): string {
    const used = state.deliverables.filter((x) => x.area === area).map((x) => Number(x.id.split('/')[1]))
    return String(Math.max(8, ...used) + 1).padStart(2, '0')
  }

  function create(input: { methodId: string; title: string; area: string; purpose: string; criteria: string[]; artifact?: string | undefined }): Deliverable {
    const x = method(input.methodId)
    const id = `${input.area}/${nextNumber(input.area)}`
    const created: Deliverable = {
      id,
      area: input.area,
      title: input.title,
      purpose: input.purpose,
      method: x.id,
      state: 'described',
      steps: steps(x.id, 0),
      criteria: input.criteria.map((text) => ({ text, done: false })),
      artifacts: input.artifact ? [input.artifact] : []
    }
    state.deliverables.unshift(created)
    write('workflow.createTicket', { type: 'deliverable', art: x.kind, methode: x.id, title: input.title }, `.scratch/${input.area}/issues/${id.split('/')[1]}-…md`)
    open(`d:${id}`)
    return created
  }

  function startWork(id: string, prompt: string): void {
    const d = deliverable(id)
    if (!d) return
    d.state = 'working'
    d.session = { title: d.title.slice(0, 40), status: 'running' }
    const first = d.steps[0]
    if (first) first.state = 'working'
    write('sessions.start', { ticket: id, prompt })
  }

  function assign(id: string, agent: string): void {
    const d = deliverable(id)
    if (!d) return
    d.agent = agent
    write('agents.addJob', { agent, ticket: id })
  }

  /** „Weiter“ nach einem Halt: stellt den nächsten Schritt als Auftrag zu (M6a). */
  function proceed(id: string): void {
    const d = deliverable(id)
    if (!d) return
    const at = d.steps.findIndex((x) => x.state === 'waiting')
    const halted = d.steps[at]
    if (!halted) return
    halted.state = 'done'
    const next = d.steps[at + 1]
    if (next) next.state = 'working'
    if (d.session) d.session.status = 'running'
    write('studio.handoff', { ticket: id, step: next?.name ?? '' }, `.minimap/studio/handoffs/ho-${id.replace('/', '-')}-schritt.md`)
    if (id === 'kundenportal/07') {
      const seq = artifact('af-seq')
      seq?.messages?.push({ id: 'm-zeit', from: 'Zahlungsdienst', to: 'Portal', label: 'Keine Antwort nach 30 s', reply: true, added: true })
    }
  }

  /** Simuliert das Ende der Arbeit: alle Schritte erledigt, Prüfspalte. */
  function finish(id: string): void {
    const d = deliverable(id)
    if (!d) return
    d.steps.forEach((x) => (x.state = 'done'))
    d.criteria.forEach((x) => (x.done = true))
    d.state = 'review'
    if (d.session) d.session.status = 'free'
    state.notes.forEach((x) => {
      if (d.artifacts.includes(x.artifact) && x.state === 'open') x.state = 'review'
    })
  }

  function accept(id: string): void {
    const d = deliverable(id)
    if (!d) return
    d.state = 'accepted'
    d.accepted = d.artifacts.map((a, i) => ({ artifact: a, hash: ['9c41e7', '5d02af'][i] ?? 'a0b1c2' }))
    for (const a of d.artifacts) state.snapshots[a] = (artifact(a)?.messages ?? []).map((x) => ({ ...x, added: false }))
    for (const a of d.accepted)
      write('studio.accept', { ticket: id, artifact: a.artifact, hash: a.hash }, `.minimap/studio/accepted/${id.replace('/', '-')}/${artifact(a.artifact)?.path.split('/').pop() ?? a.artifact}`)
    write('workflow.setStatus', { ticket: id, status: 'resolved' })
  }

  function reopen(id: string): void {
    const d = deliverable(id)
    if (!d) return
    d.state = 'review'
    write('workflow.reopen', { ticket: id })
  }

  function derive(id: string, prompt: string): void {
    const d = deliverable(id)
    if (!d) return
    d.derived = ['kundenportal/11', 'kundenportal/12']
    write('sessions.start', { ticket: id, prompt, grundlage: id })
  }

  function addNote(artifactId: string, target: string, text: string): void {
    state.notes.push({ id: `an-${state.notes.length + 1}`, artifact: artifactId, target, text, state: 'open' })
    write('studio.notes.create', { artifact: artifactId, target, text }, `.minimap/studio/notes/an-…md`)
  }

  /** Eine Änderung am User Flow: die Sequenz stützt sich darauf (M15). */
  function changeFlow(): void {
    const seq = artifact('af-seq')
    const basis = seq?.basedOn.find((x) => x.id === 'af-flow')
    if (basis) basis.changed = true
    const flow = artifact('af-flow')
    flow?.sections?.push({ id: 'teilzahlung', heading: 'Teilzahlung', text: 'Gutschein deckt nur einen Teil, der Rest per Karte.' })
  }

  /** Eine Änderung an der Sequenz selbst nach der Abnahme: „Neuere Fassung“ (M21). */
  function changeSequence(): void {
    const seq = artifact('af-seq')
    seq?.messages?.push({ id: 'm-protokoll', from: 'Portal', to: 'Bestellsystem', label: 'Fehlversuch protokollieren', added: true })
  }

  function newer(d: Deliverable): boolean {
    return d.state === 'accepted' && d.id === 'kundenportal/07' && !!artifact('af-seq')?.messages?.some((x) => x.id === 'm-protokoll')
  }

  function applyBasis(artifactId: string): void {
    write('studio.handoff', { artifact: artifactId, reason: 'Grundlage geändert' }, `.minimap/studio/handoffs/ho-grundlage.md`)
  }

  function ignoreBasis(artifactId: string, basis: string): void {
    const b = artifact(artifactId)?.basedOn.find((x) => x.id === basis)
    if (!b) return
    b.changed = false
    state.ignored = basis
    write('studio.artifacts.setBasisHash', { artifact: artifactId, basis })
  }

  function undoIgnore(artifactId: string): void {
    const b = artifact(artifactId)?.basedOn.find((x) => x.id === state.ignored)
    if (b) b.changed = true
    state.ignored = null
  }

  return {
    state,
    reset,
    write,
    deliverable,
    artifact,
    open,
    closeTab,
    create,
    startWork,
    assign,
    proceed,
    finish,
    accept,
    reopen,
    derive,
    addNote,
    changeFlow,
    changeSequence,
    newer,
    applyBasis,
    ignoreBasis,
    undoIgnore
  }
}

export type Model = ReturnType<typeof createModel>
export const modelKey: InjectionKey<Model> = Symbol('deliverables')

export function useModel(): Model {
  const model = inject(modelKey)
  if (!model) throw new Error('Modell fehlt')
  return model
}

/** Rechnet den Stand für Seitenleiste und Backlog: was dich braucht, zuerst (M23). */
export function needsYou(d: Deliverable): boolean {
  return d.state === 'review' || d.steps.some((x) => x.state === 'waiting') || d.session?.status === 'needs-you'
}
