/**
 * Die Ansprüche dieses Rechners auf Pull Requests (workflows/85, ADR 0052). Vor dem Start eines Autopiloten setzt `take` die
 * Markierung auf GitHub; hält sie schon ein anderer Rechner, startet nichts. Der eigene Anspruch ist der mit derselben
 * Kennung, die Bezeichnung zählt nicht. Einen fremden nimmt Minimap nie von selbst, nur ein Mensch gibt ihn frei
 * (`release`).
 *
 * Wie viele er zugleich nimmt, begrenzt `places.ts` (workflows/86): Es zählen eigene Ansprüche auf offene Pull Requests
 * ohne `done`, je Repository einmal, auch wenn zwei Umgebungen es zeigen.
 *
 * Gelesen werden alle Ansprüche einmal je Durchgang des regelmäßigen Lesens (`refresh`). Was dabei oder bei `take` gegen
 * einen Start spricht, gilt bis zum nächsten Durchgang: Ein wartendes Vorkommnis fragt GitHub nicht in jedem Takt.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { MachineLabel } from '../../shared/costs/team-snapshot'
import type { ClaimReason, ClaimRelease, ClaimTarget, PullClaim } from '../../shared/pull-request-claim'
import { isAccepted, isFastlane } from '../../shared/pr-labels'
import type { StackRank } from '../../shared/workflows/autopilots/stack'
import type {
  ClaimRemote,
  ClaimReply,
  ClaimsReading,
  PullRequestClaims,
  RemoteClaim
} from '../ports/pull-request-claims'
import type { WatchedPull } from '../ports/pull-request-watch'
import { createPlaces } from './places'

const DAY = 24 * 60 * 60_000
/** So lange bleibt der Anspruch auf einen geschlossenen Pull Request, damit niemand dieselbe Retro noch einmal startet. */
export const CLAIM_KEPT = 30 * DAY
/**
 * So lange hält eine nie gelesene Umgebung die übrigen auf: Kurz ein Anspruch zu viel schadet weniger, als wenn ein Ordner
 * ohne Zugang den ganzen Rechner stilllegt.
 */
export const UNREAD_WAIT = 10 * 60_000

interface Parts {
  remote(root: AbsolutePath): Promise<ClaimReply<ClaimRemote>>
  /** Dieser Rechner; `undefined`, solange seine Kennung nicht gespeichert ist: Nach einem Neustart wäre er ein anderer. */
  machine(): MachineLabel | undefined
  /**
   * Jede Umgebung, in der etwas auf Pull Requests hört, mit den zuletzt gelesenen, ohne sie, solange keines gelang, und
   * seit wann dort ohne Unterbrechung etwas zuhört.
   */
  readings(): readonly (readonly [root: AbsolutePath, pulls: readonly WatchedPull[] | undefined, since: number])[]
  /** „Pull Requests zugleich“. */
  limit(): number
  /** Ein Anspruch ist neu gelesen, genommen oder freigegeben (workflows/90). */
  changed?(): void
  now?(): number
}

interface Known extends ClaimsReading {
  /** Das Repository der Umgebung, sobald es einmal zu lesen war. */
  repository?: string | undefined
  claims: PullClaim[]
  problems: Map<number, ClaimReason>
  /** Alle Ansprüche waren einmal zu lesen, oder es gibt kein Repository; vorher ist unbekannt, was dieser Rechner hält. */
  read?: boolean | undefined
}

export function createPullRequestClaims({ remote, machine, readings, limit, changed, now = Date.now }: Parts) {
  const known = new Map<AbsolutePath, Known>()

  function stateOf(root: AbsolutePath): Known {
    const state = known.get(root) ?? { claims: [], problems: new Map() }
    known.set(root, state)
    return state
  }

  function viewsOf(claims: readonly RemoteClaim[]): PullClaim[] {
    const me = machine()?.machineId
    return claims.map(({ number, tag, content }) => {
      const own = !!content && content.machineId === me
      return { number, tag, machine: content?.machine ?? null, since: content?.at ?? null, own }
    })
  }

  /** Alle Umgebungen am selben Repository: Ein Anspruch gilt in jeder. */
  function sharing(root: AbsolutePath): Known[] {
    const state = stateOf(root)
    const { repository } = state
    return repository ? [...known.values()].filter((other) => other.repository === repository) : [state]
  }

  /** Merkt sich, was für diesen Pull Request jetzt gilt. */
  function remember(root: AbsolutePath, number: number, found: RemoteClaim | undefined): PullClaim | undefined {
    const [claim] = viewsOf(found ? [found] : [])
    for (const state of sharing(root)) {
      state.claims = [...state.claims.filter((entry) => entry.number !== number), ...(claim ? [claim] : [])]
      state.problems.delete(number)
    }
    changed?.()
    return claim
  }

  /** Derselbe Pull Request heißt in jeder Umgebung gleich; ist das Repository noch nicht gelesen, in jeder anders. */
  const keyOf = (root: AbsolutePath, number: number) => `${known.get(root)?.repository ?? root}#${number}`

  /** Nur woran noch zu arbeiten ist, belegt einen Platz: weder nach dem Merge noch nach der Abnahme. */
  const counts = (pull: WatchedPull) => pull.open && !isAccepted(pull)

  /** Was dieser Rechner dort hält, ist noch unbekannt: Pull Requests oder Ansprüche waren noch nie zu lesen. */
  const unread = (root: AbsolutePath, pulls: readonly WatchedPull[] | undefined) =>
    !pulls || (pulls.length > 0 && !stateOf(root).read)

  /** `undefined`, solange eine nie gelesene Umgebung alle aufhält; danach zählt sie nichts, bis sie gelesen ist. */
  function held(): Set<string> | undefined {
    const keys = new Set<string>()
    for (const [root, pulls, since] of readings()) {
      if (unread(root, pulls) && now() - since < UNREAD_WAIT) return undefined
      const own = new Set(stateOf(root).claims.flatMap((claim) => (claim.own ? [claim.number] : [])))
      for (const pull of pulls ?? []) if (counts(pull) && own.has(pull.number)) keys.add(keyOf(root, pull.number))
    }
    return keys
  }
  const places = createPlaces({ limit, held, now })

  function place(root: AbsolutePath, number: number, rank: StackRank) {
    if (stateOf(root).claims.some((claim) => claim.own && claim.number === number)) return 'free'
    const found = readings().find(([path]) => path === root)
    if (found && unread(root, found[1])) return 'unread'
    const pull = found?.[1]?.find((one) => one.number === number)
    return pull && !counts(pull) ? 'free' : places.ask(keyOf(root, number), rank)
  }

  async function using<T>(
    root: AbsolutePath,
    work: (store: ClaimRemote) => Promise<ClaimReply<T>>
  ): Promise<ClaimReply<T>> {
    try {
      const store = await remote(root)
      if ('reason' in store) return store
      stateOf(root).repository = store.value.repository.toLowerCase()
      return await work(store.value)
    } catch {
      return { reason: 'unavailable' }
    }
  }

  /** Wie `using`, aber nur im gezeigten Repository: Dieselbe Nummer meint in einem anderen einen anderen Pull Request. */
  const at = <T>(root: AbsolutePath, repository: string, work: (store: ClaimRemote) => Promise<ClaimReply<T>>) =>
    using(root, async (store) =>
      store.repository.toLowerCase() === repository.toLowerCase() ? work(store) : { reason: 'no-repository' as const }
    )

  /** Der Anspruch, der nach diesem Versuch auf GitHub steht: der eigene oder ein fremder. */
  async function acquire(store: ClaimRemote, number: number): Promise<ClaimReply<RemoteClaim>> {
    const me = machine()
    if (!me) return { reason: 'unavailable' }
    const before = await store.read(number)
    if ('reason' in before) return before
    if (before.value) return { value: before.value }
    const made = await store.create(number, { machineId: me.machineId, machine: me.label, at: now() })
    if ('value' in made) return made
    const { reason } = made
    // Ein anderer war schneller, oder die Antwort blieb aus: Dann sagt nur ein neues Lesen, wer ihn hat.
    if (reason !== 'exists' && reason !== 'offline' && reason !== 'unavailable') return { reason }
    const after = await store.read(number)
    if ('reason' in after) return after
    if (after.value) return { value: after.value }
    return { reason: reason === 'exists' ? 'unavailable' : reason }
  }

  async function take(root: AbsolutePath, number: number, rank: StackRank): Promise<boolean> {
    if (place(root, number, rank) !== 'free') return false
    // Ohne Unterbrechung nach der Frage, und erst zurück, wenn der Anspruch gemerkt ist.
    const giveBack = places.reserve(keyOf(root, number))
    try {
      return await claim(root, number)
    } finally {
      giveBack()
    }
  }

  async function claim(root: AbsolutePath, number: number): Promise<boolean> {
    const reply = await using(root, (store) => acquire(store, number))
    if ('value' in reply) return !!remember(root, number, reply.value)?.own
    const state = stateOf(root)
    // `unavailable` kann an diesem einen liegen, jeder andere Grund gilt für alle.
    if (reply.reason === 'unavailable') state.problems.set(number, reply.reason)
    else state.problem = reply.reason
    return false
  }

  /** Liest alle Ansprüche neu; scheitert es, bleiben die bekannten, und bis zum nächsten Durchgang startet nichts. */
  async function refresh(root: AbsolutePath): Promise<void> {
    const started = stateOf(root).claims
    const reply = await using(root, (store) => store.list())
    const { claims: before, repository, read } = stateOf(root)
    // Was dieser Rechner während des Lesens nahm, fehlt in der Antwort vielleicht noch; ohne es wäre ein Platz zu viel frei.
    const taken = before.filter((claim) => claim.own && !started.includes(claim))
    const others = (claim: PullClaim) => !taken.some(({ number }) => number === claim.number)
    const claims = 'value' in reply ? [...viewsOf(reply.value).filter(others), ...taken] : before
    const problem = 'reason' in reply ? reply.reason : undefined
    known.set(root, {
      claims,
      repository,
      problems: new Map(),
      read: read || !problem || problem === 'no-repository',
      ...(problem && { problem })
    })
    changed?.()
  }

  /** Der Anspruch eines Pull Requests, frisch gelesen für seine Ansicht. */
  async function read(root: AbsolutePath, { repository, number }: ClaimTarget): Promise<ClaimReply<PullClaim | null>> {
    const reply = await at(root, repository, (store) => store.read(number))
    if ('reason' in reply) return reply
    return { value: remember(root, number, reply.value) ?? null }
  }

  /**
   * Löscht die Markierung, die der Mensch vor sich hatte, auch eine fremde; `stale`, wenn dort inzwischen eine andere oder
   * keine steht. GitHub kennt kein Löschen mit Bedingung: Zwischen Lesen und Löschen bleibt ein Augenblick.
   */
  async function release(
    root: AbsolutePath,
    { repository, number, tag }: ClaimRelease
  ): Promise<{ value: null } | { reason: ClaimReason | 'stale' }> {
    const reply = await at(root, repository, async (store) => {
      const found = await store.read(number)
      if ('reason' in found) return found
      if (found.value?.tag !== tag) return { value: { stale: true, claim: found.value } }
      const removed = await store.remove(number)
      return 'reason' in removed ? removed : { value: { stale: false, claim: undefined } }
    })
    if ('reason' in reply) return reply
    const { stale, claim } = reply.value
    remember(root, number, claim)
    return stale ? { reason: 'stale' } : { value: null }
  }

  /** Ob dieser eigene Anspruch weg kann: Der Pull Request ist seit `CLAIM_KEPT` geschlossen. */
  async function expired(root: AbsolutePath, { number, since }: PullClaim): Promise<boolean> {
    // Ein jüngerer Anspruch zählt noch nicht; so kostet das Aufräumen meist keine Anfrage.
    if (since === null || now() - since < CLAIM_KEPT) return false
    const closed = await using(root, (store) => store.closedAt(number))
    return 'value' in closed && closed.value !== null && now() - closed.value > CLAIM_KEPT
  }

  /** Gibt eigene Ansprüche auf längst geschlossene Pull Requests frei, solange `wanted` gilt; nie einen fremden. */
  async function tidy(root: AbsolutePath, wanted: () => boolean): Promise<void> {
    const store = await using(root, async (value) => ({ value }))
    if ('reason' in store) return
    const { repository } = store.value
    for (const claim of stateOf(root).claims.filter(({ own }) => own)) {
      if (!wanted()) return
      if (await expired(root, claim)) await release(root, { repository, number: claim.number, tag: claim.tag })
    }
  }

  /**
   * Was der Stapel zeigt (workflows/90): je Umgebung die Ansprüche auf Pull Requests, an denen noch zu arbeiten ist, und
   * welche Fastlane sind. Solange kein Lesen gelang, fehlt beides.
   */
  const stands = () =>
    readings().map(([root, pulls = []]) => {
      const { claims, repository } = stateOf(root)
      const open = new Map(pulls.filter(counts).map((pull) => [pull.number, pull]))
      return {
        environment: root,
        ...(repository && { repository }),
        claims: claims
          .filter(({ number }) => open.has(number))
          .map((one) => ({ ...one, key: keyOf(root, one.number) })),
        fastlane: [...open.values()].filter(({ labels }) => isFastlane(labels)).map(({ number }) => keyOf(root, number))
      }
    })

  const port: PullRequestClaims = { keyOf, latest: (root) => known.get(root), place, take }
  return { port, stands, refresh, read, release, tidy }
}
