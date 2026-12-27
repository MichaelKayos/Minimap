/**
 * Der Zustand der Planungsfläche (releases/01): Releases mit ihrem Umfang, der Backlog, die gesammelten Änderungen
 * (D16) und alles, was daraus gerechnet wird: Tickets eines Eintrags, Stand, „in n Releases“, „nicht eingeplant“
 * und der Diff je Release-Datei. Reine Logik des Entwurfs; beim Bau wird daraus das Modell in `src/shared/` (Ticket 02).
 */
import { computed, reactive, ref } from 'vue'
import type { DiffView } from '@src/shared/git/diff-lines'
import {
  TODAY,
  type Epic,
  type Feature,
  type Release,
  type ScopeEntry,
  type ScopeKind,
  type Ticket
} from './daten'

/** Die Zahlen, die `EpicStand.vue` zeigt, dazu wer dich braucht und was läuft. */
export interface Stand {
  total: number
  closed: number
  open: number
  blocked: number
  done: number
  stuck: number
  needsYou: number
  running: number
}

export interface Dragged extends ScopeEntry {
  /** Das Release, aus dem die Karte kommt; ohne kommt sie aus dem Backlog. */
  from?: string
}

interface FileDiff {
  path: string
  view: DiffView
}

const key = (entry: ScopeEntry): string => `${entry.kind}:${entry.id}`
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
export const isOpen = (release: Release): boolean =>
  !release.invalid && (release.status === 'planned' || release.status === 'in-progress')

/** Tage von heute bis zum Datum; negativ, wenn es vorbei ist. */
export function daysUntil(date: string): number {
  return Math.round((Date.parse(date) - Date.parse(TODAY)) / 86_400_000)
}

export function standOf(tickets: readonly Ticket[]): Stand {
  const total = tickets.length
  const closed = tickets.filter((ticket) => ticket.state === 'done').length
  const blocked = tickets.filter((ticket) => ticket.state === 'blocked').length
  return {
    total,
    closed,
    open: total - closed,
    blocked,
    done: total ? (closed / total) * 100 : 0,
    stuck: total ? (blocked / total) * 100 : 0,
    needsYou: tickets.filter((ticket) => ticket.state === 'needs-you').length,
    running: tickets.filter((ticket) => ticket.state === 'running').length
  }
}

export function createPlanning(epics: Epic[], allFeatures: Feature[], initial: Release[]) {
  const features = reactive(allFeatures)
  /** Tickets ohne Feature (D17); sie liegen in einem eigenen Ordner, unabhängig vom Release (D22). */
  const loose = reactive<Ticket[]>([])
  const releases = ref<Release[]>(clone(initial))
  const saved = ref<Release[]>(clone(initial))
  const dragged = ref<Dragged>()
  const target = ref<string>()

  const featureOf = (id: string): Feature | undefined => features.find((feature) => feature.id === id)
  const epicOf = (id: string): Epic | undefined => epics.find((epic) => epic.id === id)
  const featuresOf = (epic: string): Feature[] => features.filter((feature) => feature.epic === epic)
  const ticketOf = (id: string): Ticket | undefined =>
    loose.find((ticket) => ticket.id === id) ??
    featureOf(id.slice(0, id.lastIndexOf('/')))?.tickets.find((ticket) => ticket.id === id)
  const releaseOf = (version: string): Release | undefined =>
    releases.value.find((release) => release.version === version)

  function ticketsOf(entry: ScopeEntry): Ticket[] {
    if (entry.kind === 'epic') return featuresOf(entry.id).flatMap((feature) => feature.tickets)
    if (entry.kind === 'feature') return featureOf(entry.id)?.tickets ?? []
    const ticket = ticketOf(entry.id)
    return ticket ? [ticket] : []
  }

  function titleOf(entry: ScopeEntry): string {
    if (entry.kind === 'epic') return epicOf(entry.id)?.title ?? entry.id
    if (entry.kind === 'feature') return featureOf(entry.id)?.title ?? entry.id
    return ticketOf(entry.id)?.title ?? entry.id
  }

  const found = (entry: ScopeEntry): boolean =>
    entry.kind === 'epic' ? !!epicOf(entry.id) : entry.kind === 'feature' ? !!featureOf(entry.id) : !!ticketOf(entry.id)

  /** Die Tickets eines Releases, jedes einmal (D3). */
  function releaseTickets(release: Release): Ticket[] {
    const seen = new Map<string, Ticket>()
    for (const entry of release.scope) for (const ticket of ticketsOf(entry)) seen.set(ticket.id, ticket)
    return [...seen.values()]
  }

  const openReleases = computed(() => releases.value.filter(isOpen))
  const closedReleases = computed(() => releases.value.filter((release) => !isOpen(release)))

  /** Die offenen Releases, in denen ein Ticket über irgendeinen Eintrag steht (D10). */
  function releasesOfTicket(id: string): string[] {
    return openReleases.value
      .filter((release) => releaseTickets(release).some((ticket) => ticket.id === id))
      .map((release) => release.version)
  }

  /** Die offenen Releases, die diesen Eintrag selbst oder seinen Elternteil im Umfang haben. */
  function plannedIn(entry: ScopeEntry): string[] {
    const parents: ScopeEntry[] = [entry]
    const feature = entry.kind === 'ticket' ? ticketOf(entry.id)?.feature : entry.kind === 'feature' ? entry.id : ''
    if (feature) {
      parents.push({ kind: 'feature', id: feature })
      const epic = featureOf(feature)?.epic
      if (epic) parents.push({ kind: 'epic', id: epic })
    }
    const keys = new Set(parents.map(key))
    return openReleases.value
      .filter((release) => release.scope.some((item) => keys.has(key(item))))
      .map((release) => release.version)
  }

  /** Ob im Eintrag noch etwas ist, das keinem offenen Release gehört. */
  function hasUnplanned(entry: ScopeEntry): boolean {
    if (plannedIn(entry).length) return false
    if (entry.kind === 'ticket') return true
    return ticketsOf(entry).some((ticket) => !releasesOfTicket(ticket.id).length) || !ticketsOf(entry).length
  }

  function accepts(version: string, entry: Dragged | undefined): boolean {
    const release = releaseOf(version)
    if (!entry || !release || !isOpen(release) || entry.from === version) return false
    return !release.scope.some((item) => key(item) === key(entry))
  }

  function add(version: string, entry: ScopeEntry): void {
    const release = releaseOf(version)
    if (release && !release.scope.some((item) => key(item) === key(entry)))
      release.scope.push({ kind: entry.kind, id: entry.id })
  }

  function remove(version: string, entry: ScopeEntry): void {
    const release = releaseOf(version)
    if (release) release.scope = release.scope.filter((item) => key(item) !== key(entry))
  }

  /** Ablegen: aus dem Backlog einplanen, zwischen Releases verschieben (D15). */
  function drop(version: string, entry: Dragged): void {
    if (!accepts(version, entry)) return
    if (entry.from) remove(entry.from, entry)
    add(version, entry)
  }

  /** Was sich gegenüber dem gelesenen Stand geändert hat, je Release. */
  const changes = computed(() =>
    releases.value.flatMap((release) => {
      const before = saved.value.find((item) => item.version === release.version)?.scope ?? []
      const old = new Set(before.map(key))
      const now = new Set(release.scope.map(key))
      const added = release.scope.filter((item) => !old.has(key(item)))
      const removed = before.filter((item) => !now.has(key(item)))
      return added.length || removed.length ? [{ version: release.version, before, added, removed }] : []
    })
  )

  /** Ein Zug zählt einmal: Was in einem Release fehlt und in einem anderen dazukam, ist verschoben. */
  const changeCount = computed(() => {
    const added = changes.value.flatMap((change) => change.added.map(key))
    const removed = changes.value.flatMap((change) => change.removed.map(key))
    const moved = removed.filter((item) => added.includes(item)).length
    return added.length + removed.length - moved + newTickets.value.length
  })

  const newTickets = ref<string[]>([])
  const isNew = (version: string, entry: ScopeEntry): boolean =>
    changes.value.some((change) => change.version === version && change.added.some((item) => key(item) === key(entry)))

  /** „Neues Ticket …“ auf einer Bahn (D17): mit Feature dort, ohne Feature im Ordner der losen Tickets (D22). */
  function createTicket(version: string, title: string, feature: string): void {
    const home = featureOf(feature)
    const list = home ? home.tickets : loose
    const number = String(Math.max(0, ...list.map((ticket) => Number(ticket.number))) + 1).padStart(2, '0')
    const ticket: Ticket = home
      ? { id: `${home.id}/${number}`, number, feature: home.id, title, state: 'open' }
      : { id: `tickets/${number}`, number, title, state: 'open' }
    if (home) home.tickets.push(ticket)
    else loose.push(ticket)
    newTickets.value.push(ticket.id)
    add(version, { kind: 'ticket', id: ticket.id })
  }

  const line = (entry: ScopeEntry): string => `  - ${entry.kind}: "${entry.id}"`

  /** Der Diff der Frontmatter je betroffener Release-Datei: Entfernte Einträge fallen weg, neue stehen am Ende. */
  const diffs = computed<FileDiff[]>(() =>
    changes.value.map((change) => {
      const release = releaseOf(change.version)
      const gone = new Set(change.removed.map(key))
      const head = [`status: "${release?.status ?? 'planned'}"`, change.before.length ? 'scope:' : 'scope: []']
      const lines: DiffView['hunks'][number]['lines'] = []
      let old = 7
      let now = 7
      const context = (text: string): void => void lines.push({ kind: 'context', old: old++, new: now++, text })
      const [status = '', scope = ''] = head
      context(status)
      if (change.before.length) context(scope)
      else {
        lines.push({ kind: 'removed', old: old++, new: null, text: scope })
        lines.push({ kind: 'added', old: null, new: now++, text: 'scope:' })
      }
      for (const entry of change.before) {
        if (gone.has(key(entry))) lines.push({ kind: 'removed', old: old++, new: null, text: line(entry) })
        else context(line(entry))
      }
      for (const entry of change.added) lines.push({ kind: 'added', old: null, new: now++, text: line(entry) })
      context('---')
      return {
        path: `.scratch/releases/plan/${change.version}.md`,
        view: { binary: false, hunks: [{ header: `@@ -7,${old - 7} +7,${now - 7} @@`, lines }] }
      }
    })
  )

  function save(): void {
    saved.value = clone(releases.value)
    newTickets.value = []
  }

  function discard(): void {
    for (const id of newTickets.value) {
      const at = loose.findIndex((ticket) => ticket.id === id)
      if (at >= 0) loose.splice(at, 1)
      const home = featureOf(id.slice(0, id.lastIndexOf('/')))
      if (home) home.tickets = home.tickets.filter((ticket) => ticket.id !== id)
    }
    newTickets.value = []
    releases.value = clone(saved.value)
  }

  function createRelease(version: string, name: string, planned: string): void {
    const release: Release = {
      version,
      name,
      planned,
      released: '',
      status: 'planned',
      scope: [],
      criteria: [],
      pipeline: [],
      followUp: []
    }
    const at = releases.value.findIndex((item) => !isOpen(item))
    releases.value.splice(at < 0 ? releases.value.length : at, 0, release)
    saved.value.push(clone(release))
  }

  /** „Veröffentlichen …“ (D9): Offene Tickets ziehen um oder fallen weg, erledigte stehen fest. */
  function publish(version: string, moves: Record<string, string>): void {
    const release = releaseOf(version)
    if (!release) return
    const tickets = releaseTickets(release)
    for (const [id, to] of Object.entries(moves)) if (to) add(to, { kind: 'ticket', id })
    release.shipped = tickets.filter((ticket) => ticket.state === 'done').length
    release.moved = Object.values(moves).filter(Boolean).length
    release.status = 'released'
    release.released = TODAY
    save()
  }

  const kinds: ScopeKind[] = ['epic', 'feature', 'ticket']

  return {
    epics,
    features,
    loose,
    releases,
    openReleases,
    closedReleases,
    dragged,
    target,
    kinds,
    featureOf,
    featuresOf,
    ticketOf,
    releaseOf,
    ticketsOf,
    titleOf,
    found,
    releaseTickets,
    releasesOfTicket,
    plannedIn,
    hasUnplanned,
    accepts,
    add,
    remove,
    drop,
    changes,
    changeCount,
    isNew,
    createTicket,
    diffs,
    save,
    discard,
    createRelease,
    publish
  }
}

export type Planning = ReturnType<typeof createPlanning>
