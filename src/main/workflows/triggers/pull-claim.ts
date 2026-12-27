/**
 * Der Anspruch dieses Rechners vor dem Start an einem Pull Request (workflows/85, ADR 0052). Er ist der letzte Schritt mit
 * einer Anfrage: Erst wenn alles andere den Start erlaubt, setzt `take` ihn auf GitHub, und nur mit ihm startet der Lauf.
 *
 * Hält ihn ein anderer Rechner oder lässt er sich nicht setzen, wartet das Vorkommnis, ohne spätere aufzuhalten oder einen
 * Platz unter „Gleichzeitig“ zu belegen; nach dem Merge verfällt es bei einem fremden Anspruch, denn die Arbeit danach macht
 * der andere. Bis zum nächsten Lesen der Pull Requests bleibt es dabei, ohne GitHub noch einmal zu fragen.
 *
 * Ebenso wartet es, solange auf diesem Rechner kein Platz frei ist („Pull Requests zugleich“, workflows/86).
 */
import type { AbsolutePath } from '../../../shared/brands'
import { sameJson } from '../../../shared/interactions/canonical-json'
import type { ClaimWait } from '../../../shared/pull-request-claim'
import type { PullOrigin } from '../../../shared/workflows/pull-origin'
import type { StackRank } from '../../../shared/workflows/autopilots/stack'
import type { ClaimsReading, PullRequestClaims } from '../../ports/pull-request-claims'
import type { FactSources } from './facts-wait'
import type { Activation } from './storage'

export interface ClaimSource {
  /** Die Ansprüche auf GitHub; ohne die Erweiterung, die sie hält, startet an einem Pull Request nichts. */
  claims?: (() => PullRequestClaims | undefined) | undefined
}

interface Parts extends ClaimSource, Pick<FactSources, 'facts'> {
  environment: AbsolutePath
  changed: (runId: string) => void
}

/** Was nach dem letzten Stand gegen den Start spricht. */
function waitOf(reading: ClaimsReading | undefined, pull: number): ClaimWait | undefined {
  if (reading?.problem) return { pull, reason: reading.problem }
  const claim = reading?.claims.find(({ number }) => number === pull)
  if (claim && !claim.own) return { pull, reason: 'claimed', machine: claim.machine }
  const reason = reading?.problems.get(pull)
  return reason && { pull, reason }
}

export function createPullClaims({ claims, facts, environment, changed }: Parts) {
  /** Der zuletzt gemeldete Grund je Workflow. */
  let told: Record<string, ClaimWait> = {}
  /** Für welche Pull Requests im letzten Durchgang kein Platz war, und bisher in diesem. */
  let full: ReadonlySet<number> = new Set()
  let asked = new Set<number>()

  const wait = ({ number }: PullOrigin) => waitOf(claims?.()?.latest(environment), Number(number))
  function shown(pull: PullOrigin): ClaimWait | undefined {
    const number = Number(pull.number)
    return wait(pull) ?? (full.has(number) ? { pull: number, reason: 'limit' } : undefined)
  }

  /** Der Grund, der zuerst zählt: GitHub antwortet nicht oder kein Platz ist frei, sonst der älteste fremde Anspruch. */
  function reasonOf({ status, deferred = [] }: Activation): ClaimWait | undefined {
    const pulls = status === 'active' ? deferred.flatMap(({ pull }) => pull ?? []) : []
    const [first] = pulls
    if (!first) return undefined
    const reading = facts?.()?.latest(environment)
    if (reading && 'reason' in reading) return { pull: Number(first.number), reason: reading.reason }
    const waits = pulls.flatMap((pull) => shown(pull) ?? [])
    return waits.find(({ reason }) => reason !== 'claimed') ?? waits[0]
  }

  /** `undefined`: Bekannt ist nichts, was gegen den Start spricht. */
  function verdict(pull: PullOrigin | undefined): 'wait' | 'drop' | undefined {
    const found = pull && wait(pull)
    if (!found) return undefined
    return found.reason === 'claimed' && pull.mergedInto ? 'drop' : 'wait'
  }

  return {
    verdict,
    /** Ob dieser Rechner den Pull Request noch nehmen darf; was an keinem hängt, darf. Es fragt nur, was sonst starten könnte. */
    room(pull: PullOrigin | undefined, rank: StackRank): boolean {
      if (!pull) return true
      const number = Number(pull.number)
      const place = claims?.()?.place(environment, number, rank)
      if (place === 'full') asked.add(number)
      return place === 'free'
    },
    /** Holt den Anspruch; `undefined` heißt: Dieser Rechner hält ihn. */
    async take(pull: PullOrigin, rank: StackRank): Promise<'wait' | 'drop' | undefined> {
      const own = await claims?.()?.take(environment, Number(pull.number), rank)
      return own ? undefined : (verdict(pull) ?? 'wait')
    },
    /** Das Wort für die Ansicht, als Feld der Aktivierung. */
    word(row: Activation): { claim?: ClaimWait } {
      const claim = reasonOf(row)
      return claim ? { claim } : {}
    },
    /** Nach einem Durchgang über alles Wartende: meldet die Aktivierungen, wenn ein Grund kam, ging oder anders ist. */
    tell(rows: readonly Activation[]) {
      full = asked
      asked = new Set()
      const now: typeof told = {}
      for (const row of rows) {
        const reason = reasonOf(row)
        if (reason) now[row.id] = reason
      }
      if (sameJson(now, told)) return
      told = now
      changed('')
    }
  }
}
