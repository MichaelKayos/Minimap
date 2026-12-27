/**
 * Die Momentaufnahme fürs Team (kosten/09), der reine Teil: „Für das Team speichern“ schreibt die Summen dieses
 * Rechners nach `.minimap/usage/<Bezeichnung>.json`, eine Datei je Rechner, nur auf Klick. Die Bezeichnung
 * (`machine`) wählt der Nutzer, vorgegeben ist der Hostname (`defaultMachineLabel`); der Dateiname ist sie als
 * sicherer Name (`machineFileName`). Welche Datei die eigene ist, sagt `machineId`, eine zufällige Kennung dieses
 * Rechners, nicht der Name. Ohne Benutzername oder E-Mail.
 *
 * Je Session stehen nur Zahlen und IDs darin: Beginn und Ende, Tokens je Modell, Effort und Tag (Session und
 * Subagenten getrennt), gemeldete Kosten und Dauer, Route, Ursprung einer Abzweigung, die Kennzahlen aus kosten/12
 * als Zahlen (geänderte Dateien und Pull Requests nur gezählt) und die Zuordnung (Tickets als Feature, Nummer und
 * Dateiname, Features und Epics, auch die lokale Verknüpfung aus kosten/13). Nie: Prompts, Inhalte, Werkzeugeingaben,
 * Pfade geänderter Dateien, der Worktree-Pfad, Titel der Sessions. Das Format steht in `docs/agents/issue-tracker.md`.
 *
 * Gelesen wird jede Datei über das Schema; eine ungültige oder neuere fällt ganz weg, eine ungültige Session allein,
 * auch eine mit unendlicher oder negativer Zahl.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, sessionIdSchema } from '../brands'
import { isRecord } from '../util/as-object'
import { ticketFileName, type CostData, type CostSession, type SharedLinks, type TeamInput } from './cost-data'
import {
  bucketSchema,
  count,
  counts,
  reportedMetricsSchema,
  reportedSchema,
  routeSchema,
  runtimeSchema,
  text
} from './cost-schema'

/** Die Fassung des Formats; eine Datei mit anderer Fassung liest diese Fassung nicht. */
const TEAM_SNAPSHOT_VERSION = 1

/** Der Ordner der Momentaufnahmen in der Umgebung. */
export const TEAM_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'usage')

/** So groß darf eine Momentaufnahme höchstens sein. */
export const TEAM_SNAPSHOT_MAX_BYTES = 16 * 1024 * 1024

/** Der Name, wenn vom Hostname nichts Sicheres bleibt. */
export const FALLBACK_MACHINE = 'machine'

/** So lang darf eine Bezeichnung höchstens sein. */
export const MACHINE_MAX = 63

/** Die Bezeichnung ohne Leerraum außen und ohne Steuerzeichen; `undefined`, wenn nichts bleibt oder sie zu lang ist. */
export function cleanMachineLabel(text: string): string | undefined {
  const label = text.replace(/\p{Cc}/gu, ' ').trim()
  return label && label.length <= MACHINE_MAX ? label : undefined
}

/** Die vorgegebene Bezeichnung: der Hostname bis zum ersten Punkt, sonst `machine`. */
export function defaultMachineLabel(hostname: string): string {
  return cleanMachineLabel((hostname.trim().split('.')[0] ?? '').slice(0, MACHINE_MAX)) ?? FALLBACK_MACHINE
}

/** Namen, die Windows für Geräte hält. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/

/**
 * Der Hostname als Dateiname: das erste Glied vor einem Punkt, ohne Akzente, klein, nur `a`–`z`, `0`–`9`, `-` und
 * `_`, alles andere als `-`, höchstens 63 Zeichen. Bleibt nichts, `machine`.
 */
export function machineFileName(hostname: string): string {
  const first = hostname.trim().split('.')[0] ?? ''
  const name = first
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, MACHINE_MAX)
    .replace(/^[-_]+|[-_]+$/g, '')
  if (!name) return FALLBACK_MACHINE
  return RESERVED.test(name) ? `${name}-${FALLBACK_MACHINE}` : name
}

const linksSchema = v.object({
  tickets: v.array(v.object({ feature: text, number: text, name: text })),
  features: v.array(text),
  epics: v.array(text)
})

const metricsSchema = v.object({
  tools: counts,
  failedTools: counts,
  changedFiles: count,
  outsideFiles: count,
  prompts: count,
  turns: count,
  turnMs: count,
  compactions: counts,
  skills: counts,
  webSearches: count,
  webFetches: count,
  prs: count,
  worktree: v.boolean(),
  subagents: count,
  subagentTypes: counts,
  reported: reportedMetricsSchema
})

/** Jede Zahl einer fremden Session ist endlich und nicht negativ: `1e999` liest JSON als Infinity, eine negative zöge ab. */
function saneNumbers(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0
  if (Array.isArray(value)) return value.every(saneNumbers)
  return isRecord(value) ? Object.values(value).every(saneNumbers) : true
}

const sessionFields = v.object({
  sessionId: sessionIdSchema,
  startedAt: v.exactOptional(text),
  endedAt: v.exactOptional(text),
  own: v.array(bucketSchema),
  subagents: v.array(bucketSchema),
  reported: reportedSchema,
  runtime: v.exactOptional(runtimeSchema),
  modelTime: v.exactOptional(count),
  route: routeSchema,
  forkOf: v.exactOptional(sessionIdSchema),
  metrics: metricsSchema,
  links: linksSchema
})

const sessionSchema = v.pipe(
  sessionFields,
  v.check((session) => saneNumbers(session))
)

export type SharedSession = v.InferOutput<typeof sessionSchema>

const machine = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MACHINE_MAX))
/** Fehlt in Dateien von vor der Bezeichnung (2026-12-19); sie gelten über ihren Namen. */
const machineId = v.exactOptional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(100)))

export const teamSnapshotSchema = v.object({
  version: v.literal(TEAM_SNAPSHOT_VERSION),
  machine,
  machineId,
  writtenAt: text,
  sessions: v.array(sessionSchema)
})

export type TeamSnapshot = v.InferOutput<typeof teamSnapshotSchema>

/** Die Hülle zuerst, die Sessions einzeln: Eine ungültige Session fällt allein weg. */
const envelope = v.object({
  version: v.literal(TEAM_SNAPSHOT_VERSION),
  machine,
  machineId,
  writtenAt: text,
  sessions: v.array(v.unknown())
})

/** Der Text einer Momentaufnahme; `undefined`, wenn er keine dieser Fassung ist. */
export function readTeamSnapshot(raw: string): TeamSnapshot | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  const read = v.safeParse(envelope, parsed)
  if (!read.success) return undefined
  const sessions = read.output.sessions.flatMap((one) => {
    const session = v.safeParse(sessionSchema, one)
    return session.success ? [session.output] : []
  })
  return { ...read.output, sessions }
}

/** Die Tickets einer Session als Feature, Nummer und Dateiname; Features und Epics, an denen sie selbst hängt. */
function linksOf(data: Pick<CostData, 'assignment' | 'names'>, id: string): SharedLinks {
  const place = data.assignment.sessions[id]
  if (!place) return { tickets: [], features: [], epics: [] }
  const tickets = place.tickets.flatMap((path) => {
    const feature = data.assignment.tickets[path]?.feature
    const number = data.names.tickets[path]?.number
    return feature && number !== undefined ? [{ feature, number, name: ticketFileName(path) }] : []
  })
  return { tickets, features: [...place.directFeatures], epics: [...place.directEpics] }
}

/** Die Kennzahlen aus kosten/12 nur als Zahlen: geänderte Dateien und Pull Requests gezählt. */
function sharedMetricsOf(metrics: CostSession['metrics']): SharedSession['metrics'] {
  return {
    tools: metrics.tools,
    failedTools: metrics.failedTools,
    changedFiles: metrics.changedFiles.length + (metrics.unlisted?.changedFiles ?? 0),
    outsideFiles: metrics.outsideFiles,
    prompts: metrics.prompts,
    turns: metrics.turns,
    turnMs: metrics.turnMs,
    compactions: metrics.compactions,
    skills: metrics.skills,
    webSearches: metrics.webSearches,
    webFetches: metrics.webFetches,
    prs: metrics.prs.length + (metrics.unlisted?.prs ?? 0),
    worktree: metrics.worktree,
    subagents: metrics.subagents,
    subagentTypes: metrics.subagentTypes,
    reported: metrics.reported
  }
}

/** Eine Session nur mit Zahlen und IDs; jedes Feld einzeln genannt, damit nichts Lokales mitkommt. */
function sharedSessionOf(session: CostSession, links: SharedLinks): SharedSession {
  const shared: SharedSession = {
    sessionId: session.sessionId,
    own: session.own,
    subagents: session.subagents,
    reported: session.reported,
    route: session.route,
    metrics: sharedMetricsOf(session.metrics),
    links
  }
  if (session.startedAt !== undefined) shared.startedAt = session.startedAt
  if (session.endedAt !== undefined) shared.endedAt = session.endedAt
  if (session.runtime) shared.runtime = session.runtime
  if (session.modelTime !== undefined) shared.modelTime = session.modelTime
  if (session.forkOf) shared.forkOf = session.forkOf
  return shared
}

/** Hat die Session Verbrauch: Tokens oder einen gemeldeten Betrag? Wie „Teuerste Sessions“ (kosten/06). */
function used(session: CostSession): boolean {
  const tokens = [...session.own, ...session.subagents].some(
    ({ tokens: t }) => t.input + t.output + t.cacheWrite5m + t.cacheWrite1h + t.cacheRead > 0
  )
  return tokens || (session.reported.kind !== 'missing' && session.reported.cost.totalCostUSD > 0)
}

/** Dieser Rechner: seine Bezeichnung und seine Kennung. */
export interface MachineLabel {
  label: string
  machineId: string
}

/** Die Momentaufnahme der eigenen Sessions mit Verbrauch (`data.sessions`, ohne die anderer Rechner). */
export function teamSnapshotOf(
  data: Pick<CostData, 'sessions' | 'assignment' | 'names'>,
  { label, machineId }: MachineLabel,
  writtenAt: string
): TeamSnapshot {
  return {
    version: TEAM_SNAPSHOT_VERSION,
    machine: label,
    machineId,
    writtenAt,
    sessions: data.sessions.filter(used).map((session) => sharedSessionOf(session, linksOf(data, session.sessionId)))
  }
}

/** Eine fremde Session als Session des Stoffs: Dateien und Pull Requests nur gezählt (`unlisted`). */
function teamSessionOf({ links: _links, metrics, ...rest }: SharedSession): CostSession {
  const { changedFiles, prs, ...numbers } = metrics
  return {
    ...rest,
    transcriptMissing: false,
    metrics: { ...numbers, changedFiles: [], prs: [], unlisted: { changedFiles, prs } }
  }
}

/**
 * Die Sessions der anderen Rechner, jede einmal: Eine eigene Session (`own`) gilt immer, sonst die aus der jüngsten
 * Momentaufnahme (`writtenAt`, dann nach Rechnername). `undefined` ohne Momentaufnahmen.
 */
export function teamInputOf(snapshots: readonly TeamSnapshot[], own: Iterable<string>): TeamInput | undefined {
  if (!snapshots.length) return undefined
  const ordered = [...snapshots].sort(
    (a, b) => (a.writtenAt < b.writtenAt ? 1 : a.writtenAt > b.writtenAt ? -1 : 0) || (a.machine < b.machine ? -1 : 1)
  )
  const taken = new Set<string>(own)
  const team: TeamInput = { machines: [], sessions: [] }
  for (const snapshot of ordered) {
    let added = 0
    for (const session of snapshot.sessions) {
      if (taken.has(session.sessionId)) continue
      taken.add(session.sessionId)
      team.sessions.push({ session: teamSessionOf(session), links: session.links })
      added++
    }
    team.machines.push({ name: snapshot.machine, writtenAt: snapshot.writtenAt, sessions: added })
  }
  return team
}
