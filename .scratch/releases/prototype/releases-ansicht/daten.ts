/**
 * Die Daten des Clickdummys releases/01: Epics und Bereiche dieses Repos mit ihren Tickets (Titel der Bereiche
 * `release`, `release-workflow` und `releases` echt, die übrigen und alle Stände erfunden) und fünf Releases.
 * „Heute“ ist fest der 2026-12-24, damit die Bilder gleich bleiben. Die Lastdaten (`#last`) sind erfunden.
 */

export type TicketState = 'open' | 'running' | 'needs-you' | 'blocked' | 'review' | 'done'

export interface Ticket {
  /** `<bereich>/NN`, ohne Feature `tickets/NN` (D22). */
  id: string
  number: string
  /** Fehlt bei einem Ticket, das nur zum Release gehört (D17). */
  feature?: string
  title: string
  state: TicketState
}

export interface Feature {
  id: string
  title: string
  epic?: string
  tickets: Ticket[]
}

export interface Epic {
  id: string
  title: string
}

export type ScopeKind = 'epic' | 'feature' | 'ticket'
export interface ScopeEntry {
  kind: ScopeKind
  id: string
}

export type ReleaseStatus = 'planned' | 'in-progress' | 'released' | 'cancelled'
export type StepState = 'waiting' | 'running' | 'ready' | 'failed'

/** Ein Freigabekriterium aus der Release-Datei (D23): mit `ticket` kommt der Stand von dort, sonst wird es abgehakt. */
export interface Criterion {
  ticket?: string
  title: string
  state: 'done' | 'running' | 'open'
}

export interface PipelineStep {
  id: 'draft' | 'packages' | 'tag' | 'publish'
  state: StepState
  parts?: { name: string; state: StepState }[]
}

export interface FollowUp {
  kind: 'bug' | 'nightly'
  title: string
  ref: string
  state: 'open' | 'running' | 'done'
}

export interface Release {
  version: string
  name: string
  planned: string
  released: string
  status: ReleaseStatus
  scope: ScopeEntry[]
  /** Nach dem Veröffentlichen: Zahl der ausgelieferten und der verschobenen Tickets. */
  shipped?: number
  moved?: number
  criteria: Criterion[]
  pipeline: PipelineStep[]
  notes?: { added: string[]; fixed: string[] }
  followUp: FollowUp[]
  /** Grund einer ungültigen Datei aus der geschlossenen Menge der Spec. */
  invalid?: 'invalid-version' | 'invalid-yaml' | 'version-mismatch'
  file?: string
}

export const TODAY = '2026-12-24'

type Row = [number: string, title: string, state: TicketState]

function feature(id: string, title: string, epic: string | undefined, rows: Row[]): Feature {
  const tickets = rows.map(([number, name, state]) => ({ id: `${id}/${number}`, number, feature: id, title: name, state }))
  return epic ? { id, title, epic, tickets } : { id, title, tickets }
}

export const epics: Epic[] = [
  { id: 'early-access-release', title: 'Early-Access-Release' },
  { id: 'releasing-and-publishing', title: 'Releasing and publishing' },
  { id: 'feature-backlog', title: 'Feature Backlog' },
  { id: 'autopilot', title: 'Autopilot' },
  { id: 'integrations', title: 'Integrations' }
]

export function features(): Feature[] {
  return [
    feature('release', 'Release', 'early-access-release', [
      ['01', 'Release-Stand festlegen', 'done'],
      ['02', 'Pakete veröffentlichen', 'running'],
      ['03', 'Erstnutzung auf sauberem Rechner', 'needs-you'],
      ['04', 'Doku am Release-Stand', 'done'],
      ['05', 'Sicherheitsrichtlinie und Prüfung', 'review'],
      ['06', 'Fehler melden', 'done'],
      ['07', 'Probe mit externen Nutzern', 'blocked']
    ]),
    feature('setup-onboarding', 'Setup und Onboarding', 'early-access-release', [
      ['01', 'Erststart ohne Projekt', 'done'],
      ['02', 'Anbieter erkennen', 'done'],
      ['03', 'Projektordner wählen', 'done'],
      ['04', 'Fehlende CLI melden', 'done'],
      ['05', 'Rundgang durch das Fenster', 'done'],
      ['06', 'Beispielprojekt anlegen', 'review'],
      ['07', 'Einstellungen übernehmen', 'open'],
      ['08', 'Hinweise beim ersten Ticket', 'open']
    ]),
    feature('security', 'Security', 'early-access-release', [
      ['01', 'Bedrohungsmodell', 'done'],
      ['02', 'Signierte Pakete', 'done'],
      ['03', 'Rechte der Vorschau', 'done'],
      ['04', 'Abhängigkeiten prüfen', 'done'],
      ['05', 'Meldeweg für Lücken', 'needs-you'],
      ['06', 'Schlüssel im Schlüsselbund', 'blocked']
    ]),
    feature('user-manuals', 'User Manuals', 'early-access-release', [
      ['01', 'Erste Schritte', 'done'],
      ['02', 'Sessions und Anbieter', 'done'],
      ['03', 'Workflow-Board', 'done'],
      ['04', 'Tastenkürzel', 'running'],
      ['05', 'Fehlersuche', 'open']
    ]),
    feature('releases', 'Releases', 'releasing-and-publishing', [
      ['01', 'Clickdummy der Releases-Ansicht', 'running'],
      ['02', 'Modell und Lesen der Release-Dateien', 'open'],
      ['03', 'Hauptprozess liest, beobachtet und schreibt Releases', 'open'],
      ['04', 'Releases-Ansicht im Feature Backlog', 'blocked'],
      ['05', 'Veröffentlichen mit shipped', 'blocked'],
      ['06', 'Erstes Release 0.1.0', 'open']
    ]),
    feature('release-workflow', 'Release-Workflow', 'releasing-and-publishing', [
      ['01', 'Grilling Release-Workflow', 'done'],
      ['02', 'Test-Build für drei Plattformen', 'done'],
      ['03', 'App-ID festlegen', 'open'],
      ['04', 'Release-Entwurf', 'open'],
      ['05', 'Changelog', 'open'],
      ['06', 'Beta-Release', 'open'],
      ['07', 'Plattformen unabhängig', 'open']
    ]),
    feature('updates', 'Updates', 'releasing-and-publishing', [
      ['01', 'Version prüfen', 'done'],
      ['02', 'Update anbieten', 'done'],
      ['03', 'Herunterladen im Hintergrund', 'review'],
      ['04', 'Neustart mit laufenden Sessions', 'needs-you'],
      ['05', 'Kanal Beta', 'open'],
      ['06', 'Rückfall auf die alte Version', 'open']
    ]),
    feature('workflow-board', 'Workflow-Board', 'feature-backlog', [
      ['86', 'Spalten ausblenden', 'done'],
      ['87', 'Filter merken', 'review'],
      ['88', 'Release am Ticket zeigen', 'open'],
      ['89', 'Karten nach Typ färben', 'open']
    ]),
    feature('projektkarte', 'Projektkarte', 'feature-backlog', [
      ['11', 'Zoomstufe Nah', 'running'],
      ['12', 'Liste mit denselben Daten', 'open'],
      ['13', 'Herkunft und Folgen', 'open']
    ]),
    feature('always-on-agents', 'Always on Agents', 'autopilot', [
      ['41', 'Warteschlange nach PR-Rang', 'review'],
      ['42', 'Pause bei rotem Lauf', 'open'],
      ['43', 'Freigabe je Ticket', 'open']
    ]),
    feature('autopilot-dialog', 'Autopilot-Dialog', 'autopilot', [
      ['07', 'Grenzen je Tag', 'open'],
      ['08', 'Protokoll der Starts', 'open']
    ]),
    feature('github', 'GitHub', 'integrations', [
      ['21', 'Issues übernehmen', 'open'],
      ['22', 'Checks am Pull Request', 'running'],
      ['23', 'Labels abgleichen', 'open']
    ]),
    feature('ollama-integration', 'Ollama', 'integrations', [
      ['09', 'Modelle auflisten', 'done'],
      ['10', 'Kontextgröße je Modell', 'open']
    ]),
    feature('sessions', 'Sessions', undefined, [
      ['27', 'Titel aus dem ersten Prompt', 'done'],
      ['28', 'Archiv durchsuchen', 'open'],
      ['29', 'Sessions gruppieren', 'open']
    ]),
    feature('terminal', 'Terminal', undefined, [
      ['14', 'Schrift je Terminal', 'open'],
      ['15', 'Verlauf sichern', 'open']
    ])
  ]
}

const criteria010 = (): Criterion[] => [
  { ticket: 'release/01', title: 'Release-Stand festlegen', state: 'done' },
  { ticket: 'release/02', title: 'Pakete veröffentlichen', state: 'running' },
  { ticket: 'release/03', title: 'Erstnutzung auf sauberem Rechner', state: 'open' },
  { ticket: 'release/04', title: 'Doku am Release-Stand', state: 'done' },
  { ticket: 'release/05', title: 'Sicherheitsrichtlinie und Prüfung', state: 'running' },
  { title: 'Lizenzhinweise geprüft', state: 'done' },
  { title: 'Ankündigung geschrieben', state: 'open' }
]

function pipeline(states: [StepState, StepState, StepState, StepState], parts?: StepState[]): PipelineStep[] {
  const names = ['Windows x64', 'macOS Apple silicon', 'Linux x64']
  return [
    { id: 'draft', state: states[0] },
    {
      id: 'packages',
      state: states[1],
      parts: names.map((name, at) => ({ name, state: parts?.[at] ?? states[1] }))
    },
    { id: 'tag', state: states[2] },
    { id: 'publish', state: states[3] }
  ]
}

export function releases(): Release[] {
  return [
    {
      version: '0.1.0',
      name: 'Early Access',
      planned: '2027-01-15',
      released: '',
      status: 'in-progress',
      scope: [
        { kind: 'epic', id: 'early-access-release' },
        { kind: 'feature', id: 'updates' },
        { kind: 'ticket', id: 'workflow-board/88' }
      ],
      criteria: criteria010(),
      pipeline: pipeline(['waiting', 'waiting', 'waiting', 'waiting']),
      notes: {
        added: ['Erststart ohne Projekt', 'Anbieter erkennen', 'Signierte Pakete', 'Update anbieten'],
        fixed: ['Rechte der Vorschau', 'Fehlende CLI melden']
      },
      followUp: []
    },
    {
      version: '0.2.0',
      name: 'Releases im Backlog',
      planned: '2027-03-01',
      released: '',
      status: 'planned',
      scope: [
        { kind: 'feature', id: 'releases' },
        { kind: 'feature', id: 'release-workflow' },
        { kind: 'ticket', id: 'workflow-board/88' }
      ],
      criteria: [],
      pipeline: pipeline(['waiting', 'waiting', 'waiting', 'waiting']),
      followUp: []
    },
    {
      version: '0.3.0',
      name: 'Projektkarte',
      planned: '',
      released: '',
      status: 'planned',
      scope: [],
      criteria: [],
      pipeline: pipeline(['waiting', 'waiting', 'waiting', 'waiting']),
      followUp: []
    },
    {
      version: '0.1.0-beta.7',
      name: 'Beta 7',
      planned: '2026-12-10',
      released: '2026-12-12',
      status: 'released',
      scope: [{ kind: 'epic', id: 'feature-backlog' }],
      shipped: 41,
      moved: 3,
      criteria: [],
      pipeline: pipeline(['ready', 'ready', 'ready', 'ready']),
      notes: {
        added: ['Spalten ausblenden', 'Titel aus dem ersten Prompt', 'Modelle auflisten'],
        fixed: ['Version prüfen', 'Test-Build für drei Plattformen']
      },
      followUp: [
        { kind: 'bug', title: 'Update bleibt bei 99 % stehen', ref: 'updates/07', state: 'running' },
        { kind: 'bug', title: 'Filter des Boards leer nach Neustart', ref: 'workflow-board/90', state: 'open' },
        { kind: 'nightly', title: 'Nachtlauf Windows: Journey 07 rot', ref: 'testarchitektur/93', state: 'done' }
      ]
    },
    {
      version: '0.1.0-beta.6',
      name: 'Beta 6',
      planned: '2026-11-26',
      released: '2026-11-28',
      status: 'released',
      scope: [],
      shipped: 36,
      moved: 0,
      criteria: [],
      pipeline: pipeline(['ready', 'ready', 'ready', 'ready']),
      followUp: []
    }
  ]
}

/** Der Stand der Pipeline mitten im Lauf (Zustand `pipeline`). */
export const runningPipeline = (): PipelineStep[] =>
  pipeline(['ready', 'running', 'waiting', 'waiting'], ['ready', 'running', 'failed'])

export const cancelledRelease = (): Release => ({
  version: '0.1.5',
  name: 'Zwischenstand',
  planned: '2027-02-01',
  released: '',
  status: 'cancelled',
  scope: [{ kind: 'feature', id: 'github' }],
  criteria: [],
  pipeline: pipeline(['waiting', 'waiting', 'waiting', 'waiting']),
  followUp: []
})

export const invalidRelease = (): Release => ({
  version: '0.2',
  name: '',
  planned: '',
  released: '',
  status: 'planned',
  scope: [],
  criteria: [],
  pipeline: [],
  followUp: [],
  invalid: 'invalid-version',
  file: '0.2.md'
})

/** Lastdaten: zwölf Einträge im ersten Release, sieben offene und zwölf veröffentlichte Releases. */
export function loadReleases(): Release[] {
  const base = releases()
  const first = base[0]
  if (first) {
    first.scope = [
      { kind: 'epic', id: 'early-access-release' },
      { kind: 'epic', id: 'autopilot' },
      { kind: 'feature', id: 'updates' },
      { kind: 'feature', id: 'github' },
      { kind: 'feature', id: 'sessions' },
      { kind: 'feature', id: 'terminal' },
      { kind: 'ticket', id: 'workflow-board/86' },
      { kind: 'ticket', id: 'workflow-board/87' },
      { kind: 'ticket', id: 'workflow-board/88' },
      { kind: 'ticket', id: 'workflow-board/89' },
      { kind: 'ticket', id: 'projektkarte/11' },
      { kind: 'ticket', id: 'projektkarte/12' }
    ]
  }
  const open: Release[] = ['0.4.0', '0.5.0', '0.6.0', '1.0.0-rc.1'].map((version, at) => ({
    version,
    name: ['Integrationen', 'Teams', 'Remote', 'Release Candidate'][at] ?? '',
    planned: `2027-0${at + 4}-15`,
    released: '',
    status: 'planned',
    scope: at === 0 ? [{ kind: 'epic', id: 'integrations' }] : [],
    criteria: [],
    pipeline: pipeline(['waiting', 'waiting', 'waiting', 'waiting']),
    followUp: []
  }))
  const done: Release[] = Array.from({ length: 10 }, (_, at) => ({
    version: `0.0.${19 - at}`,
    name: `Vorschau ${19 - at}`,
    planned: '2026-10-01',
    released: `2026-${at < 5 ? '11' : '10'}-${String(27 - at * 2).padStart(2, '0')}`,
    status: 'released',
    scope: [],
    shipped: 30 - at,
    moved: at % 3,
    criteria: [],
    pipeline: pipeline(['ready', 'ready', 'ready', 'ready']),
    followUp: []
  }))
  return [...base.slice(0, 3), ...open, ...base.slice(3), ...done]
}
