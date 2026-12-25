/**
 * Die Fastlane eines Rechners über gestellten Umgebungen (workflows/88): Laufjournal und Stapel im Speicher, jeder Halt und
 * jedes Fortsetzen schreibt wie `halts/` einen Prüfpunkt. Den echten Weg vom Label bis zur Session prüfen die Tests unter
 * `app/pull-request-autopilot/`.
 */
import { vi } from 'vitest'
import { createFastlane } from '@src/main/workflows'
import type { LaneForTickets, TicketLane, TicketRun, TicketWork } from '@src/main/ports/ticket-lane'
import type { FactsReading } from '@src/main/ports/pull-request-facts'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { fakePage } from '@tests/fakes/connection'

export const MINUTE = 60_000
type Seat = ReturnType<ReturnType<typeof createFastlane>['seat']>
type Controls = Parameters<Seat['attach']>[0]
type Row = Parameters<Seat['turnOf']>[0]
type Item = Parameters<Seat['turnOf']>[1]

const settled = () => new Promise<void>((done) => setImmediate(done))
const halt = { reason: 'fastlane', phase: 'halted', sessions: [] }

/** Ein Lauf des Ticket-Autopiloten am Ticket `number` des Features. */
export const ticketRun = (
  feature: string,
  number: string,
  standing: TicketRun['standing'],
  at: number,
  more: Partial<TicketRun> = {}
): TicketRun => ({ ...ticketAt(feature, number), standing, at, since: at, ...more })
export const ticketAt = (feature: string, number: string) => ({ ticket: `.scratch/${feature}/issues/${number}-a.md` })

export function rechner() {
  const world = { now: 1000 * MINUTE, unreadable: false }
  const journal: { environment: string; run: WorkflowRun }[] = []
  const entries: Row[] = []
  const data = {
    runs: { read: () => (world.unreadable ? { reason: 'unavailable' } : { value: { runs: journal } }) },
    triggers: { read: () => ({ value: { entries } }) }
  }
  const create = () => createFastlane(data as unknown as Parameters<typeof createFastlane>[0], () => world.now)
  let fastlane = create()

  function step(runId: string, status: string, own?: typeof halt, pending: { nodeId: string }[] = []) {
    const entry = journal.find(({ run }) => run.runId === runId)
    if (!entry) throw new Error('Lauf fehlt: ' + runId)
    const point = {
      sequence: entry.run.checkpoints.length + 1,
      at: world.now,
      state: { status, pending },
      halt: own
    }
    entry.run = { ...entry.run, checkpoints: [...entry.run.checkpoints, point as never] }
  }

  /** Eine Umgebung am Repository `org/<name>`, sofern `repository` nichts anderes sagt; `lane`: ihr echter Ticket-Autopilot. */
  function place(name: string, repository = 'org/' + name, lane?: TicketLane) {
    const environment = absolutePath('/projects/' + name)
    const state = {
      open: true,
      pulls: [] as WatchedPull[],
      offline: false,
      feature: undefined as boolean | undefined,
      /** Je Ordner; sonst gilt `feature`. */
      features: new Map<string, boolean | undefined>(),
      /** Woran der Ticket-Autopilot der Umgebung arbeitet (workflows/89). */
      tickets: { runs: [], ready: [] } as TicketWork,
      /** Je Pull Request die Ordner der Features, deren Tickets sein Datensatz nennt. */
      records: new Map<number, string[]>(),
      resting: new Set<string>()
    }
    const controls = {
      drain: vi.fn<Controls['drain']>(async () => undefined),
      halts: {
        halt: vi.fn<Controls['halts']['halt']>(async (runId) => {
          step(runId, 'paused', halt)
          return { state: 'halted' }
        }),
        resume: vi.fn<Controls['halts']['resume']>(async (runId) => {
          step(runId, 'running')
          return { state: 'resumed' }
        }),
        resting: async (runId: string) => state.resting.has(runId)
      }
    }
    const page = fakePage(1)
    const touch = vi.fn()
    let asked: LaneForTickets | undefined
    const reading = (): FactsReading =>
      state.offline
        ? { at: world.now, reason: 'offline' }
        : { at: world.now, until: world.now + 10 * MINUTE, pulls: state.pulls, login: 'kim' }
    const sit = () => {
      const seat = fastlane.seat({
        environment,
        page: () => (state.open ? page : undefined),
        facts: () => ({
          latest: reading,
          read: async () => true,
          featuresOf: (_, number) => state.records.get(number) ?? []
        }),
        claims: () => ({ keyOf: (_: string, number: number) => `${repository}#${number}` }) as never,
        feature: async (folder) => (state.features.has(folder) ? state.features.get(folder) : state.feature),
        tickets: lane ?? { join: (lane) => void (asked = lane), read: () => state.tickets, touch }
      })
      seat.attach(controls)
      return seat
    }
    let seat = sit()
    /** Ein Autopilot dieser Umgebung; `trigger` steht auch in den Läufen, die er startet. */
    function autopilot(id: string, trigger: Record<string, unknown> = { kind: 'event' }) {
      const row = { environment, id, status: 'active', trigger, deferred: [] } as unknown as Row
      entries.push(row)
      const pullOf = (number?: number) => (number ? { pull: { number: String(number), branch: 'b' } } : {})
      return {
        row,
        item: (number?: number) =>
          ({ key: String(number), at: world.now, values: {}, ...pullOf(number) }) as unknown as Item,
        run(runId: string, number?: number) {
          const nodes = [
            { id: 'start', kind: 'start', settings: { trigger } },
            { id: 'job', kind: 'prompt', name: 'Umsetzen' },
            { id: 'pruefen', kind: 'human', name: 'Befund bestätigen' }
          ]
          const run = {
            runId,
            definition: { id, name: 'Umsetzen', nodes },
            unattended: true,
            checkpoints: [],
            ...pullOf(number)
          }
          journal.push({ environment, run: run as unknown as WorkflowRun })
          step(runId, 'running')
        }
      }
    }
    return {
      state,
      controls,
      touch,
      /** Was die Fastlane dem Ticket-Autopiloten dieser Umgebung sagt. */
      get lane() {
        if (!asked) throw new Error('Fastlane fehlt')
        return asked
      },
      autopilot,
      get seat() {
        return seat
      },
      sit: () => void (seat = sit())
    }
  }
  return {
    world,
    step,
    place,
    status: (runId: string) => journal.find(({ run }) => run.runId === runId)?.run.checkpoints.at(-1)?.state.status,
    async tick({ seat }: ReturnType<typeof place>, minutes = 0) {
      world.now += minutes * MINUTE
      await seat.settle()
      await settled()
    },
    overview: () => fastlane.overview(),
    /** Neustart der App: Danach nimmt jede Umgebung mit `sit` ihren Platz wieder ein. */
    restart: () => void (fastlane = create())
  }
}
