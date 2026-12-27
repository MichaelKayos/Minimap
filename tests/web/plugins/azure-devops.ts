/**
 * Azure DevOps in `npm run dev:web` (azure-devops/02 bis 05): nicht verbunden, mit einem Vorschlag aus `origin`.
 * Verbinden und Abrufen gelingen nach kurzer Zeit und lassen sich abbrechen; ab dem zweiten Abruf fragt er nach zwei von
 * Hand geänderten Dateien. Mit `?azure=<Zahl>` ist der Ordner schon verbunden und hat zu den Beispielen so viele Work
 * Items mehr, dazu eines mit langen Namen; mit `&unconfirmed` ist die Verbindung nicht bestätigt, mit
 * `&changed` dazu eine andere als bisher, mit `&unfetched` noch nicht abgerufen und mit `&empty` ohne Work Items. Nichts geht an einen Dienst.
 */
import type { AzureConnection } from '../../../src/shared/azure-devops/connection'
import type {
  BacklogItem,
  BacklogState,
  FetchReport,
  OverwriteAnswer,
  OverwriteQuestion
} from '../../../src/shared/azure-devops/backlog'
import type { TeamsState } from '../../../src/shared/azure-devops/teams'
import type { ConnectionState } from '../../../src/shared/azure-devops/state'
import { azureDevOps } from '../../../src/shared/contract/azure-devops'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

const none: ConnectionState = {
  kind: 'none',
  suggestion: { organization: 'nordlicht', project: 'Nordlicht App' }
}

const TOTAL = 142
const item = (
  id: number,
  type: string,
  title: string,
  state: string,
  more: Partial<BacklogItem> = {}
): BacklogItem => ({
  ...{ id, type, title, state, edited: false },
  ...{
    iteration: 'Nordlicht App',
    area: id < 1300 ? String.raw`Nordlicht App\Abrechnung` : String.raw`Nordlicht App\Portal`
  },
  ...more
})
const examples: BacklogItem[] = [
  item(1201, 'Epic', 'Rechnungen im Kundenportal', 'Active'),
  item(1210, 'Feature', 'Rechnungen als CSV exportieren', 'Active', { parent: 1201, assigned: 'Kim Berger' }),
  item(1214, 'User Story', 'Zeitraum für den Export wählen', 'Active', { parent: 1210, assigned: 'Kim Berger' }),
  item(1215, 'User Story', 'Export per E-Mail erhalten', 'New', { parent: 1210 }),
  item(1220, 'Feature', 'Rechnung als PDF ansehen', 'New', { parent: 1201 }),
  item(1221, 'User Story', 'Vorschau im Browser öffnen', 'New', { parent: 1220 }),
  item(1231, 'Task', 'Auswahl mit Kalender bauen', 'New', { parent: 1214 }),
  item(1232, 'Bug', 'Umlaute in Firmennamen fehlen im Export', 'Active', {
    ...{ parent: 1210, assigned: 'Jo Lindner', edited: true }
  }),
  item(1302, 'Epic', 'Anmeldung vereinfachen', 'New'),
  item(1303, 'Feature', 'Anmeldung per Link', 'Resolved', { parent: 1302, assigned: 'Kim Berger' }),
  item(1310, 'User Story', 'Link läuft nach 15 Minuten ab', 'Resolved', { parent: 1303, edited: true }),
  // Das Elternteil 1100 ist abgeschlossen und fehlt: Das Work Item steht oben.
  item(1405, 'Bug', 'Suche findet keine Kundennummern mit führender Null', 'Active', {
    ...{ parent: 1100, assigned: 'Jo Lindner' }
  })
]
const teamId = (end: number) => `7f0c1a52-93a5-4c7e-8d5e-0b8f7a1c2d3${end}`
const team = (end: number, name: string) => ({
  ...{ id: teamId(end), name },
  scope: { areas: [{ path: `Nordlicht App\\${name}`, children: true }], iteration: '' }
})
const sampleTeams: TeamsState = {
  teams: [team(1, 'Abrechnung'), team(2, 'Portal'), { id: teamId(3), name: 'Vertrieb' }]
}
const longNames = item(
  1500,
  'Product Backlog Item',
  'Als Sachbearbeiterin mit mehreren Mandanten möchte ich Rechnungen aller Gesellschaften eines Konzerns gemeinsam nach Zeitraum, Status und Währung filtern',
  'Bereit zur Umsetzung nach Freigabe',
  { assigned: 'Maximiliane von Hohenberg-Lindenau', edited: true }
)
/** Je 98 unter einem Epic: 14 Features mit je 6 Work Items. */
const many = (count: number): BacklogItem[] =>
  Array.from({ length: count }, (_, index) => {
    const id = 2001 + index
    const inEpic = index % 99
    if (inEpic === 0) return item(id, 'Epic', `Ausbaustufe ${id}`, 'New')
    const inFeature = (inEpic - 1) % 7
    if (inFeature === 0) return item(id, 'Feature', `Baustein ${id}`, 'Active', { parent: id - inEpic })
    return item(id, inFeature % 4 ? 'User Story' : 'Bug', `Schritt ${id}`, 'New', { parent: id - inFeature })
  })

/** Beim Laden gibt es in den Tests ohne DOM keine Adresse. */
const query = new URLSearchParams(globalThis.location?.search)
const extra = query.get('azure')
const isUnconfirmed = query.has('unconfirmed') || query.has('changed')
const sampleItems = (): BacklogItem[] => {
  if (query.has('empty')) return []
  return extra ? [...examples, longNames, ...many(Number(extra))] : examples
}
const given: AzureConnection | undefined =
  extra === null ? undefined : { organization: 'nordlicht', project: 'Nordlicht App' }
const question: OverwriteQuestion = {
  id: 'frage',
  files: [
    { file: '4712.md', title: 'Export nach CSV', change: 'update' },
    { file: '4718.md', title: 'Import prüfen', change: 'remove' }
  ]
}
const report = (answer: OverwriteAnswer): FetchReport => ({
  incomplete: false,
  kept: answer === 'keep' ? question.files.map(({ file }) => ({ file, why: 'edited' })) : []
})

const stateOf = (items: readonly BacklogItem[]): BacklogState => ({
  items: items.length,
  edited: items.filter(({ edited }) => edited).length,
  ...(!isUnconfirmed &&
    !query.has('unfetched') && { fetched: { at: new Date(2026, 11, 23, 14, 5).getTime(), incomplete: false } })
})

function sampleBacklog({ answer, emit }: FakeTransport): void {
  let items = given ? sampleItems() : []
  let state: BacklogState = given ? stateOf(items) : { items: 0, edited: 0 }
  let teams: TeamsState = given ? sampleTeams : { teams: [] }
  let cancelled = false
  let settle: ((answer?: OverwriteAnswer) => void) | undefined
  const show = (next: BacklogState): void => {
    state = next
    emit(azureDevOps.backlogChanged, next)
  }
  answer(azureDevOps.backlog, () => state)
  answer(azureDevOps.items, () => items)
  answer(azureDevOps.teams, () => teams)
  answer(azureDevOps.chooseTeam, ({ team: chosen }) => {
    teams = { teams: teams.teams, ...(chosen && { chosen }) }
  })
  answer(azureDevOps.cancelFetch, () => {
    cancelled = true
    settle?.()
  })
  answer(azureDevOps.answerOverwrite, (input) => settle?.(input.answer))
  answer(azureDevOps.fetch, async () => {
    const { running: _, ...before } = state
    let answered: OverwriteAnswer | undefined = 'keep'
    cancelled = false
    for (let done = 0; done < TOTAL && !cancelled; done += 24) {
      show({ ...before, running: { done, total: TOTAL } })
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    if (before.edited && !cancelled) {
      const asked = new Promise<OverwriteAnswer | undefined>((resolve) => (settle = resolve))
      show({ ...before, running: { done: TOTAL, total: TOTAL }, question })
      answered = await asked
    }
    if (cancelled || !answered) {
      show(before)
      return { reason: 'cancelled' }
    }
    const edited = answered === 'keep' ? question.files.length : 0
    items = sampleItems()
    teams = { ...sampleTeams, ...teams, teams: sampleTeams.teams }
    show({ items: items.length, edited, fetched: { at: Date.now(), incomplete: false } })
    return { value: before.fetched ? report(answered) : { incomplete: false, kept: [] } }
  })
}

function sampleAzure(transport: FakeTransport): void {
  const { answer } = transport
  sampleBacklog(transport)

  let connection = given
  let confirmed = !isUnconfirmed
  let stop: (() => void) | undefined
  const state = (): ConnectionState => {
    if (!connection) return none
    if (confirmed) return { kind: 'connected', connection }
    const before = query.has('changed') ? { organization: 'suedwind', project: 'Portal' } : undefined
    return { kind: 'unconfirmed', connection, ...(before && { before }) }
  }
  answer(azureDevOps.state, state)
  answer(azureDevOps.connect, async (input) => {
    const cancelled = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 2_500)
      stop = () => {
        clearTimeout(timer)
        resolve(true)
      }
    })
    if (cancelled) return { reason: 'cancelled' }
    connection = input
    confirmed = true
    return { value: state() }
  })
  answer(azureDevOps.cancel, () => stop?.())
  answer(azureDevOps.disconnect, () => {
    connection = undefined
    return { value: state() }
  })
}

export const sample: PluginSample = {
  plugin: 'azure-devops',
  sample: sampleAzure,
  defaults: ({ answer }) => {
    answer(azureDevOps.state, () => ({ kind: 'none' }))
    answer(azureDevOps.backlog, () => ({ items: 0, edited: 0 }))
    answer(azureDevOps.items, () => [])
    answer(azureDevOps.teams, () => ({ teams: [] }))
  }
}
