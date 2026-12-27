/** Erfundene Daten: Organisation „nordlicht“, Projekt „Kundenportal“. Nichts stammt aus einem echten Projekt. */
import { reactive } from 'vue'
import { contract } from '@src/shared/contract'
import type { PrInspection, PullRequest } from '@src/shared/pull-requests'
import type { ClickdummyData } from '@clickdummy/kit'
import type { Texte } from './texte'

export type Reason = keyof Texte['reasons']
export const suggestion = { organization: 'nordlicht', project: 'Kundenportal' }
/** Die bestätigte Verbindung dieses Ordners. */
export const connection = reactive({ ...suggestion })
export const fetchedAt = new Date(2026, 11, 23, 14, 5)

export interface WorkItem {
  id: number
  title: string
  type: string
  state: string
  parent?: number
  assigned?: string
  edited?: boolean
}
type More = Partial<Pick<WorkItem, 'assigned' | 'edited'>>
const item = (id: number, type: string, title: string, state: string, parent?: number, more: More = {}): WorkItem => ({
  id,
  type,
  title,
  state,
  ...(parent ? { parent } : {}),
  ...more
})
const base: WorkItem[] = [
  item(1201, 'Epic', 'Rechnungen im Kundenportal', 'Active'),
  item(1210, 'Feature', 'Rechnungen als CSV exportieren', 'Active', 1201, { assigned: 'Kim Berger' }),
  item(1214, 'User Story', 'Zeitraum für den Export wählen', 'Active', 1210, { assigned: 'Kim Berger' }),
  item(1231, 'Task', 'Auswahl mit Kalender bauen', 'New', 1214),
  item(1232, 'Bug', 'Umlaute in Firmennamen fehlen im Export', 'Active', 1210, {
    assigned: 'Jo Lindner',
    edited: true
  }),
  item(1215, 'User Story', 'Export per E-Mail erhalten', 'New', 1210),
  item(1220, 'Feature', 'Rechnung als PDF ansehen', 'New', 1201),
  item(1221, 'User Story', 'Vorschau im Browser öffnen', 'New', 1220),
  item(1302, 'Epic', 'Anmeldung vereinfachen', 'New'),
  item(1303, 'Feature', 'Anmeldung per Link', 'Resolved', 1302, { assigned: 'Kim Berger' }),
  item(1310, 'User Story', 'Link läuft nach 15 Minuten ab', 'Resolved', 1303, { edited: true }),
  // Elternteil 1100 ist abgeschlossen und fehlt in der Liste: Das Work Item steht oben.
  item(1405, 'Bug', 'Suche findet keine Kundennummern mit führender Null', 'Active', 1100, { assigned: 'Jo Lindner' })
]
const longName = item(
  1500,
  'Product Backlog Item',
  'Als Sachbearbeiterin mit mehreren Mandanten möchte ich Rechnungen aller Gesellschaften eines Konzerns gemeinsam nach Zeitraum, Status und Währung filtern',
  'Bereit zur Umsetzung nach Freigabe',
  undefined,
  { assigned: 'Maximiliane von Hohenberg-Lindenau', edited: true }
)

function manyItems(): WorkItem[] {
  const items: WorkItem[] = []
  for (let epic = 0; epic < 12; epic++) {
    const top = 2000 + epic
    items.push(item(top, 'Epic', `Ausbaustufe ${epic + 1}`, epic % 3 ? 'New' : 'Active'))
    for (let feature = 0; feature < 12; feature++) {
      const id = 10000 + epic * 12 + feature
      const name = `${epic + 1}.${feature + 1}`
      items.push(item(id, 'Feature', `Baustein ${name}`, 'New', top))
      for (let story = 0; story < 7; story++)
        items.push(
          item(id * 10 + story, story % 4 ? 'User Story' : 'Bug', `Schritt ${name}.${story + 1}`, 'New', id)
        )
    }
  }
  return items
}
export const workItems = (load: boolean, longNames: boolean): WorkItem[] => [
  ...(longNames ? [longName] : []),
  ...base,
  ...(load ? manyItems() : [])
]

export function fileOf(entry: WorkItem): string {
  const { organization, project } = connection
  return [
    '---',
    'source: azure-devops',
    `organization: ${organization}`,
    `project: ${project}`,
    `id: ${entry.id}`,
    `title: ${entry.title}`,
    `type: ${entry.type}`,
    `state: ${entry.state}`,
    ...(entry.parent ? [`parent: ${entry.parent}`] : []),
    ...(entry.assigned ? [`assigned: ${entry.assigned}`] : []),
    `iteration: ${project}\\Sprint 24`,
    `url: https://dev.azure.com/${organization}/${project}/_workitems/edit/${entry.id}`,
    'revision: 7',
    '---',
    '',
    `# ${entry.title}`,
    '',
    '> Aus Azure DevOps übernommen',
    '',
    '## Beschreibung',
    '',
    'Der Export enthält alle Rechnungen des gewählten Zeitraums.',
    '',
    '## Abnahmekriterien',
    '',
    '- Der Zeitraum lässt sich auf den Tag genau wählen.',
    '- Ohne Rechnungen im Zeitraum entsteht keine Datei.'
  ].join('\n')
}

type CheckState = keyof Texte['checkStates']
export interface Check {
  name: string
  state: CheckState
  required?: boolean
  detail?: string
}
export interface Checks {
  result: keyof Texte['results']
  policies: Check[]
  runs: Check[]
  external: Check[]
}
const policies = (build: CheckState, reviewers: CheckState): Check[] => [
  { name: 'Mindestens 2 Prüfer', state: reviewers, required: true },
  { name: 'Build: portal-ci', state: build, required: true },
  { name: 'Kommentare gelöst', state: 'notApplicable', required: true },
  { name: 'Verknüpfte Work Items', state: 'approved' }
]
export const checks: Record<'red' | 'stale' | 'unknown' | 'passed', Checks> = {
  red: {
    result: 'failed',
    policies: policies('rejected', 'running'),
    runs: [
      { name: 'portal-ci', state: 'failed', detail: '20261223.4 · 13:52' },
      { name: 'portal-e2e', state: 'running', detail: '20261223.2 · 13:58' }
    ],
    external: [{ name: 'sonar/quality-gate', state: 'succeeded' }]
  },
  stale: {
    result: 'open',
    policies: policies('queued', 'approved'),
    runs: [{ name: 'portal-ci', state: 'stale', detail: '20261222.9 · 17:20' }],
    external: []
  },
  unknown: {
    result: 'unknown',
    policies: policies('unknown', 'approved'),
    runs: [{ name: 'portal-ci', state: 'unknown' }],
    external: [{ name: 'sonar/quality-gate', state: 'unknown' }]
  },
  passed: {
    result: 'passed',
    policies: policies('approved', 'approved'),
    runs: [{ name: 'portal-ci', state: 'succeeded', detail: '20261223.5 · 14:01' }],
    external: []
  }
}

export interface AzurePr {
  number: number
  repository: string
  status: 'draft' | 'active' | 'completed' | 'abandoned'
  author: string
}
/** Was der Bau als optionales Feld `azure` am PullRequest führt; hier daneben, weil es das Feld noch nicht gibt. */
export const azure = new Map<string, AzurePr>([
  ['az-482', { number: 482, repository: 'kundenportal', status: 'active', author: 'Kim Berger' }],
  ['az-479', { number: 479, repository: 'kundenportal', status: 'draft', author: 'Jo Lindner' }],
  ['az-97', { number: 97, repository: 'rechnungsdienst', status: 'active', author: 'Kim Berger' }],
  ['az-484', { number: 484, repository: 'kundenportal', status: 'active', author: 'Kim Berger' }],
  ['az-485', { number: 485, repository: 'kundenportal', status: 'draft', author: 'Jo Lindner' }],
  ['az-471', { number: 471, repository: 'kundenportal', status: 'completed', author: 'Jo Lindner' }]
])
/** Der lokale PR mit zwei offenen Azure-PRs gleicher Quelle und gleichen Ziels. */
export const unclearId = 'pr-mail'
export const candidates = ['az-484', 'az-485']

const pr = (id: string, title: string, branch: string, more: Partial<PullRequest> = {}): PullRequest => ({
  id,
  title,
  description: '',
  stage: null,
  assignees: [],
  branch,
  base: 'main',
  worktree: null,
  contextId: null,
  platform: null,
  merged: false,
  closed: false,
  blockers: [],
  tickets: [],
  favorite: false,
  notes: [],
  approval: null,
  local: false,
  ...more
})
const pulls: PullRequest[] = [
  pr('az-482', 'Zeitraum für den Export wählen', 'feature/export-zeitraum', {
    stage: 'in-review',
    favorite: true,
    local: true,
    description: 'Der Export fragt nach Beginn und Ende.'
  }),
  pr('az-479', 'Umlaute im CSV-Export', 'fix/umlaute', { description: 'Schreibt die Datei als UTF-8 mit BOM.' }),
  pr('gh-41', 'Hilfeseite überarbeiten', 'docs/hilfe', {
    assignees: ['jo'],
    stage: 'in-development',
    platform: {
      kind: 'github',
      number: 41,
      url: 'https://github.com/beispiel/portal/pull/41',
      draft: false,
      head: 'c0ffee1',
      labels: [],
      author: 'jo',
      repository: 'beispiel/portal'
    }
  }),
  pr(unclearId, 'Export per E-Mail', 'feature/export-mail', { local: true, stage: 'in-development' }),
  pr('az-484', 'Export per E-Mail', 'feature/export-mail'),
  pr('az-485', 'Export per E-Mail, zweiter Anlauf', 'feature/export-mail'),
  pr('az-97', 'Zeitraum für den Export wählen', 'feature/export-zeitraum'),
  pr('az-471', 'Summen im Export runden', 'fix/summen', { merged: true })
]
const inspection: PrInspection = {
  head: '4f1c2ab',
  base: '90be771',
  diff: [
    '--- a/src/export.ts',
    '+++ b/src/export.ts',
    '@@ -12,2 +12,3 @@',
    '-export function rows(all: Invoice[]) {',
    '+export function rows(all: Invoice[], from: Date, to: Date) {',
    '+  all = all.filter((entry) => entry.date >= from && entry.date <= to)'
  ].join('\n'),
  dirty: false,
  commits: ['4f1c2ab Zeitraum im Export', '1d03e9c Auswahl für Beginn und Ende'],
  checks: [],
  comments: []
}
const answers =
  (items: PullRequest[]): ClickdummyData =>
  (sample) => {
    const syncedAt = new Date(2026, 11, 23, 13, 40).getTime()
    sample.answer(contract.pullRequests.list, () => ({
      value: { items, invalid: 0, revision: 1, login: 'jo', syncedAt }
    }))
    sample.answer(contract.pullRequests.inspect, () => ({ value: inspection }))
  }
export const data = answers(pulls)
export const loadData: ClickdummyData = (sample) => {
  const many = Array.from({ length: 60 }, (_, index) => {
    const id = `az-${500 + index}`
    azure.set(id, {
      number: 500 + index,
      repository: index % 5 ? 'kundenportal' : 'rechnungsdienst',
      status: index % 4 ? 'active' : 'draft',
      author: index % 2 ? 'Kim Berger' : 'Jo Lindner'
    })
    return pr(id, `Baustein ${index + 1}`, `feature/baustein-${index + 1}`)
  })
  answers([...pulls, ...many])(sample)
}
