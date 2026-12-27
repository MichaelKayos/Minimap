/**
 * Was als Nächstes laufen darf (agent-inbox/55): Der Zusteller fragt hier, was gegen einen Start spricht, welche
 * Nachrichten zusammen in einen Turn gehören und ob ein Lauf noch für alle gilt. Schreibt selbst nichts ins Journal.
 */
import type { DeliveryReason } from '../../shared/agent-inbox/delivery'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { AbsolutePath } from '../../shared/brands'
import { additionalLimit, effectiveLimits } from './chain-controls'
import { planBundle, type Bundle, type BundleItem, type ReservedItem } from './delivery-bundles'
import type { DeliveryInput } from './delivery-input'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'
import { chainDeadline, chainLimit, nextCandidate, startableRows, turnDeadline } from './delivery-policy'
import { sameTurnProfile, type ActiveTurn, type DeliveryRuntime } from './delivery-turn'

export type { Bundle } from './delivery-bundles'
export type ReservedBundle = [...ReservedItem[], ReservedItem]

export const leading = <T>(items: readonly [...T[], T]): T => items[items.length - 1]!
export const rowsIn = <T extends DeliveryRecord>(items: readonly { row: T }[]): T[] => items.map(({ row }) => row)
export const rowsOf = (turn: Pick<ActiveTurn, 'members' | 'row'>): DeliveryRecord[] => [...turn.members, turn.row]

/** Meldet das Ende des nächsten Ruhefensters. Hält die App beim Beenden nicht auf; `Infinity` hebt die Meldung auf. */
export function createWindowTimer(run: () => Promise<unknown>) {
  let timer: NodeJS.Timeout | undefined
  return {
    set(delay: number) {
      clearTimeout(timer)
      if (!Number.isFinite(delay)) return
      timer = setTimeout(() => void run().catch(() => undefined), Math.max(0, delay))
      timer.unref()
    }
  }
}

/** Hebt der Nutzer ein Limit für eine der Nachrichten auf, läuft der eine Turn ohnehin, und die übrigen gehen mit. */
export const liftsLimit = (rows: readonly DeliveryRecord[]): boolean => rows.some(({ limitLifted }) => limitLifted)

type Step = { refused: DeliveryRecord; reason: DeliveryReason } | { at: number } | { items: Bundle }

interface Parts {
  root: AbsolutePath
  journal: DeliveryJournal
  runtime: DeliveryRuntime
  input(): DeliveryInput
  enabled(): boolean
  now(): number
}

export function createDeliverySelection({ root, journal, runtime, input, enabled, now }: Parts) {
  function refusal(row: DeliveryRecord, follows = false): DeliveryReason | undefined {
    if (!input().canDeliver(row, journal)) return 'source-changed'
    const at = now()
    return (
      chainLimit(row, journal.deliveries.values(), effectiveLimits(journal, row.correlationId), at) ??
      additionalLimit(journal, row, input().source(row)?.message, at, follows)
    )
  }

  function item<T extends DeliveryRecord>(row: T): (BundleItem & { row: T }) | undefined {
    const source = input().source(row)
    return source && { row, ...source }
  }

  /** Das Bündel um `row` aus allem, was gerade starten dürfte. */
  function around(row: DeliveryRecord, choices: readonly DeliveryRecord[]) {
    const profile = input().profile(row.recipient)
    const anchor = item(row)
    if (!profile || !anchor) return undefined
    const others = runtime.bundling ? choices.filter((other) => !refusal(other, true)) : []
    const at = now()
    const end = turnDeadline(row, journal, at).at
    // Die früheste Frist gilt für den ganzen Turn: Nur wer genauso viel Zeit hat, läuft mit, sonst verlöre einer davon.
    const alike = others.filter((other) => turnDeadline(other, journal, at).at === end)
    const items = alike.flatMap((other) => item(other) ?? [])
    return planBundle(anchor, items, profile, runtime.bundling, at)
  }

  /**
   * Der nächste Schritt eines Durchgangs: eine Zeile, die warten muss, ein Bündel zum Starten oder ab wann es darf.
   * `inspected` sammelt, was der Durchgang schon entschieden hat.
   */
  function next(active: DeliveryRecord[], inspected: Set<string>, lastThread: string | undefined): Step | undefined {
    const choices = startableRows(journal, active, inspected)
    const row = nextCandidate(journal, choices, lastThread)
    if (!row) return undefined
    inspected.add(row.id)
    const reason = refusal(row)
    if (reason) return { refused: row, reason }
    const bundle = around(row, choices)
    if (!bundle) return { at: Infinity }
    for (const id of bundle.ids) inspected.add(id)
    return bundle
  }

  /** Dieselben Nachrichten mit dem Stand des Journals; fehlt eine Quelle, gibt es kein Bündel. */
  function refreshed(rows: readonly DeliveryRecord[]): Bundle | undefined {
    const current = rows.flatMap((row) => item(journal.deliveries.get(row.id) ?? row) ?? [])
    const lead = current.pop()
    return lead && current.length === rows.length - 1 ? [...current, lead] : undefined
  }

  function current(rows: readonly DeliveryRecord[], profile: AgentProfile): boolean {
    const allowed = (row: DeliveryRecord) =>
      input().canDeliver(row, journal) && sameTurnProfile(profile, input().profile(row.recipient))
    return enabled() && rows.every(allowed)
  }

  /** Die Zeilen des Laufs, die führende zuletzt, solange er noch für alle gilt. */
  function running(turn: ActiveTurn): [...DeliveryRecord[], DeliveryRecord] | undefined {
    const rows = rowsOf(turn).flatMap(({ id }) => journal.deliveries.get(id) ?? [])
    if (rows.some((row) => row.status !== 'running' || row.runId !== turn.row.runId)) return undefined
    const lead = rows.pop()
    return lead?.id === turn.row.id ? [...rows, lead] : undefined
  }

  const expired = (rows: readonly DeliveryRecord[], at: number) =>
    rows.filter(
      (row) => chainDeadline(row, journal.deliveries.values(), effectiveLimits(journal, row.correlationId), at) <= at
    )

  /** Die früheste Frist aller Ketten im Bündel. */
  function deadline(rows: readonly DeliveryRecord[], at: number) {
    const [first, ...others] = rows.map((row) => turnDeadline(row, journal, at))
    return others.reduce((soonest, next) => (next.at < soonest.at ? next : soonest), first!)
  }

  /** Der Lauf für das Bündel und wer daran teilnimmt; koordinierte Aufträge brauchen dafür den Anspruch. */
  async function begin(rows: readonly DeliveryRecord[], at: number) {
    if (!rows.some(({ managed }) => managed)) return { runId: runtime.uuid(), ids: new Set(rows.map(({ id }) => id)) }
    const live = () => enabled() && rows.every((row) => input().canDeliver(row, journal))
    return runtime.dispatch?.begin(root, rows, deadline(rows, at).at, live)
  }

  const kindOf = (row: DeliveryRecord): AgentProfile['provider'] =>
    input().profile(row.recipient)?.provider ?? 'claude-code'

  return { kindOf, refusal, next, refreshed, current, running, expired, deadline, begin }
}
