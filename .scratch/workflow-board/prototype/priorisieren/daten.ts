/**
 * Die Daten des Clickdummys: Features und Tickets dieses Repos (Stand in `repo.json`, erzeugt aus `.scratch/`, ohne
 * eingestellte Features) und die Epics aus `.minimap/workflow.json`. Erfunden: welche Features den Autopilot an haben,
 * eine Session „braucht dich“ weit unten in „Software Design“ und eine laufende in „Workflow-Board“. Die Lastdaten sind
 * ein erfundenes Repo mit 7 Epics, 47 Features, eines mit zwölf.
 */
import type { ClickdummyData } from '@clickdummy/kit'
import { entryPath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { messagesFor } from '@src/shared/i18n'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Feature, Ticket, WorkflowConfigState, WorkflowEpic, WorkflowSnapshot } from '@src/shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '@src/shared/workflow/prompt'
import { sid } from '@tests/fakes/session-id'
import workflowText from '../../../../.minimap/workflow.json?raw'
import repoText from './repo.json?raw'

type Sample = Parameters<ClickdummyData>[0]

const repo = JSON.parse(repoText) as { features: RawFeature[] }
const workflowJson = JSON.parse(workflowText) as { epics: WorkflowEpic[] }

interface RawTicket {
  number: string
  title: string
  status: string
  type: string
  stage: string
}
interface RawFeature {
  id: string
  title: string
  description: string
  epic: string
  tickets: RawTicket[]
}

export interface Dataset {
  epics: WorkflowEpic[]
  features: Feature[]
  tickets: Ticket[]
  /** Features mit `autopilot: true` in ihrer `spec.md` (Q93). */
  autopilot: string[]
}

function featureOf(raw: RawFeature): Feature {
  return {
    id: raw.id,
    path: entryPath(`.scratch/${raw.id}`),
    title: raw.title,
    description: raw.description,
    hasSpec: true,
    hasMap: false,
    hasIssues: raw.tickets.length > 0,
    sunset: false,
    sunsetReason: '',
    epic: raw.epic,
    sessions: [],
    specHash: `spec-${raw.id}`,
    autopilot: false,
    fastlane: false
  }
}

function ticketOf(feature: string, raw: RawTicket, sessions: Ticket['sessions'] = []): Ticket {
  const status = raw.status as Ticket['status']
  return {
    path: entryPath(`.scratch/${feature}/issues/${raw.number}.md`),
    feature,
    number: raw.number,
    title: raw.title,
    description: '',
    type: raw.type as Ticket['type'],
    status,
    statusText: raw.status,
    stage: raw.stage,
    blockedBy: [],
    criteria: [],
    references: [],
    sessions,
    archivedFrom: '',
    resolvedFrom: '',
    sunsetFrom: '',
    sections: [],
    comments: '',
    markdown: `# ${raw.number}: ${raw.title}\n`,
    hash: `h-${feature}-${raw.number}`
  }
}

/** Hängt die Beispiel-Sessions an das erste offene Ticket eines Features: `sitzung-1` braucht dich, `sitzung-2` läuft. */
function withSessions(raws: readonly RawFeature[], needsYou: string, running: string): Ticket[] {
  return raws.flatMap((raw) => {
    const open = raw.tickets.findIndex((ticket) => ticket.status !== 'resolved')
    return raw.tickets.map((ticket, index) => {
      const session = index !== open ? [] : raw.id === needsYou ? [sid('sitzung-1')] : raw.id === running ? [sid('sitzung-2')] : []
      return ticketOf(raw.id, ticket, session)
    })
  })
}

const LONG = 'Sehr lange Bezeichnung eines Features, das viel zu viel auf einmal will und darum umbricht'

/** Dieses Repo. */
export function repoData(long: boolean): Dataset {
  const raws = repo.features.map((raw, index) =>
    long && index === 0 ? { ...raw, title: LONG, description: raw.description + ' ' + raw.description } : raw
  )
  const design = raws.filter((raw) => raw.epic === 'software-design').sort((a, b) => a.title.localeCompare(b.title))
  const needsYou = design.at(-1)?.id ?? ''
  return {
    epics: workflowJson.epics.map((epic, index) =>
      long && index === 1 ? { ...epic, title: 'Agentic Development, Worktrees, Live-Scrollen und alles dazwischen' } : epic
    ),
    features: raws.map(featureOf),
    tickets: withSessions(raws, needsYou, 'workflow-board'),
    autopilot: ['always-on-agents', 'workflow-board', 'the-minimap-cli']
  }
}

const LOAD_EPICS = ['Plattform', 'Spielwelt', 'Figuren', 'Kamera', 'Netzwerk', 'Werkzeuge', 'Veröffentlichung']
const LOAD_SIZES = [12, 7, 6, 5, 4, 3, 2]

/** Erfundenes Repo für Last: 7 Epics, 39 Features darin und 8 ohne Epic. */
export function loadData(): Dataset {
  const raws: RawFeature[] = []
  LOAD_EPICS.forEach((title, e) => {
    const epic = title.toLowerCase().replace('ö', 'oe')
    for (let i = 0; i < LOAD_SIZES[e]!; i++) {
      raws.push({
        id: `${epic}-${i + 1}`,
        title: `${title} ${i + 1}`,
        description: `Teil ${i + 1} von ${title}.`,
        epic,
        tickets: Array.from({ length: 3 + (i % 4) }, (_, n) => ({
          number: String(n + 1).padStart(2, '0'),
          title: `Schritt ${n + 1}`,
          status: n === 0 ? 'resolved' : n === 1 ? 'ready-for-agent' : 'needs-triage',
          type: 'task',
          stage: ''
        }))
      })
    }
  })
  for (let i = 0; i < 8; i++)
    raws.push({ id: `lose-${i + 1}`, title: `Idee ${i + 1}`, description: '', epic: '', tickets: [] })
  return {
    epics: LOAD_EPICS.map((title) => ({ id: title.toLowerCase().replace('ö', 'oe'), title, description: '', features: [] })),
    features: raws.map(featureOf),
    tickets: withSessions(raws, 'plattform-11', 'spielwelt-2'),
    autopilot: ['plattform-1', 'plattform-2', 'spielwelt-1']
  }
}

let live: Sample | undefined
let revision = 1000
let base: WorkflowConfigState | undefined
let current: Dataset | undefined

/** Beantwortet Konfiguration und Stand des Boards mit dem Datensatz; `source` ist `local` ohne `.minimap/workflow.json`. */
export function install(sample: Sample, data: Dataset, source: 'repo' | 'local', withEpics: boolean): void {
  live = sample
  current = withEpics ? data : { ...data, epics: [], features: data.features.map((one) => ({ ...one, epic: '' })) }
  const columns = messagesFor('de').workflow.defaultColumns
  const config = defaultConfig(columns, defaultPrompts.de, defaultFeaturePrompts.de, defaultBoardPrompts.de)
  base = { config: { ...config, epics: current.epics }, source, ...(source === 'repo' ? { hash: 'h0' } : {}) }
  const state = base
  const dataset = current
  sample.answer(contract.workflow.config, () => state)
  sample.answer(contract.workflow.show, () => {
    setTimeout(() => sample.emit(contract.workflow.snapshot, snapshotOf(dataset.features)), 0)
  })
}

/** Der Datensatz, mit dem `install` antwortet. */
export const dataset = (): Dataset => current ?? repoData(false)

function snapshotOf(features: readonly Feature[]): WorkflowSnapshot & { revision: number } {
  return { root: '.scratch', features: [...features], tickets: dataset().tickets, unreadable: [], revision: ++revision }
}

/**
 * Was die App nach dem Schreiben läse: Features in der neuen Reihenfolge (die Seitenleiste folgt ihr) und Epics in der
 * neuen Reihenfolge der Konfiguration.
 */
export function publish(features: readonly Feature[], epicOrder: readonly string[]): void {
  if (!live || !base) return
  const epics = epicOrder.flatMap((id) => base!.config.epics.filter((epic) => epic.id === id))
  live.emit(contract.workflow.configChanged, { ...base, config: { ...base.config, epics } })
  live.emit(contract.workflow.snapshot, snapshotOf(features))
}
