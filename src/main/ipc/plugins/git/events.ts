/**
 * Die Ereignisse `git.*` der Erweiterung Git (architecture/131, Plan E3): die eine Stelle, an der sie entstehen. Was
 * die Wächter je Arbeitskopie sehen, kommt hierher: der Wächter des Checkouts je Fenster für den Hauptordner
 * (`createCheckoutWatch`, mit Zustand und Upstream) und der Beobachter der Worktrees für die verknüpften
 * (`./worktree-checkouts.ts`, nur Branch und Commit). Es gibt keine zweite Abfrage.
 *
 * - Der erste Blick auf eine Arbeitskopie ist ihr Stand und meldet nichts: Start und Öffnen einer Umgebung bleiben
 *   still, erst die erste Änderung danach meldet sich. Ein Blick ohne Ergebnis (Git sperrt, scheitert) ändert nichts.
 * - Gebündelt wie `files.changed`: Die erste Änderung startet `COLLECT_MS`, danach je Art höchstens ein Ereignis vom
 *   Stand davor zum letzten. Was hin und zurück ging, meldet nichts.
 * - Ein Branchwechsel meldet `git.branch-changed`, nicht dazu `git.head-moved`: Der kommt nur auf demselben Branch.
 * - Zwei Fenster derselben Umgebung: Es zählt der Wächter des ersten, schließt es, der des nächsten. So kommt kein
 *   Ereignis doppelt, und ein später Blick eines anderen Fensters meldet keinen alten Stand.
 * - Mit dem letzten Wächter einer Umgebung vergisst sie den Stand; ein neues Öffnen beginnt wieder still.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../../shared/brands'
import { CHECKOUT_STATES, UPSTREAM_STATES, type CheckoutFacts } from '../../../../shared/git/checkout-facts'
import type { gitPlugin } from '../../../../shared/plugins/git'
import { branchName, checkoutId, commitHash } from '../../../../shared/git/checkout-ids'
import { collect, type Collector } from '../../../../shared/util/collect'
import type { PluginScope } from '../define'

/** So lange sammelt sie Änderungen einer Arbeitskopie, bevor die Ereignisse gehen. */
export const COLLECT_MS = 250

/** Was ein Wächter sah, geprüft: Ein Branch, den Git nicht annähme, oder ein kaputter Hash meldet nichts. */
const observationSchema = v.object({
  checkout: checkoutId,
  branch: branchName,
  head: v.nullable(commitHash),
  status: v.optional(v.picklist(CHECKOUT_STATES)),
  upstream: v.optional(v.picklist(UPSTREAM_STATES))
})
type Observation = v.InferOutput<typeof observationSchema>

/** Woher der Stand einer Arbeitskopie kommt: Wächter des Checkouts oder Beobachter der Worktrees. */
type Source = 'checkout' | 'linked'

interface Tracked {
  environment: AbsolutePath
  source: Source
  /** Der zuletzt gemeldete Stand. */
  base: Observation
  latest: Observation
  collector: Collector
}

const same = (a: Observation, b: Observation): boolean =>
  a.checkout === b.checkout &&
  a.branch === b.branch &&
  a.head === b.head &&
  a.status === b.status &&
  a.upstream === b.upstream

export function createGitEvents(scope: Pick<PluginScope<typeof gitPlugin>, 'publish'>, collectMs = COLLECT_MS) {
  const tracked = new Map<string, Tracked>()
  /** Die Wächter des Checkouts je Umgebung, in der Folge ihres Starts; es zählt der erste. */
  const watchers = new Map<AbsolutePath, object[]>()

  /** Meldet, was sich seit dem letzten Stand änderte, je Art einmal. */
  function flush(entry: Tracked): void {
    const { base, latest, environment } = entry
    entry.base = latest
    const at = { environment, checkout: latest.checkout }
    if (base.branch !== latest.branch) {
      scope.publish('git.branch-changed', { ...at, from: base.branch, to: latest.branch })
    } else if (base.head !== null && latest.head !== null && base.head !== latest.head) {
      scope.publish('git.head-moved', { ...at, from: base.head, to: latest.head, branch: latest.branch })
    }
    if (base.status && latest.status && base.status !== latest.status) {
      scope.publish('git.status-changed', { ...at, state: latest.status })
    }
    if (base.upstream && latest.upstream && base.upstream !== latest.upstream) {
      scope.publish('git.upstream-changed', { ...at, state: latest.upstream })
    }
  }

  function observe(environment: AbsolutePath, source: Source, facts: CheckoutFacts): void {
    const parsed = v.safeParse(observationSchema, facts)
    if (!parsed.success) return
    const next = parsed.output
    const key = `${environment}\0${next.checkout}`
    const entry = tracked.get(key)
    if (!entry) {
      const fresh: Tracked = {
        environment,
        source,
        base: next,
        latest: next,
        collector: collect(collectMs, () => flush(fresh))
      }
      tracked.set(key, fresh)
      return
    }
    if (same(entry.latest, next)) return
    entry.latest = next
    entry.collector.touch()
  }

  /** Vergisst die Arbeitskopien der Umgebung aus `source`, außer denen in `keep`. */
  function forget(environment: AbsolutePath, source: Source, keep: ReadonlySet<string> = new Set()): void {
    for (const [key, entry] of tracked) {
      if (entry.environment !== environment || entry.source !== source || keep.has(entry.latest.checkout)) continue
      entry.collector.cancel()
      tracked.delete(key)
    }
  }

  return {
    /** Ein Wächter des Checkouts der Umgebung beginnt (`CheckoutObserver`). */
    open(environment: AbsolutePath) {
      const handle = {}
      const list = watchers.get(environment) ?? []
      list.push(handle)
      watchers.set(environment, list)
      let open = true
      return {
        seen(facts: CheckoutFacts | null): void {
          if (open && facts && watchers.get(environment)?.[0] === handle) observe(environment, 'checkout', facts)
        },
        close(): void {
          if (!open) return
          open = false
          const rest = (watchers.get(environment) ?? []).filter((other) => other !== handle)
          if (rest.length) return void watchers.set(environment, rest)
          watchers.delete(environment)
          forget(environment, 'checkout')
        }
      }
    },
    /** Die verknüpften Worktrees der Umgebung, wie ihr Beobachter sie zuletzt sah; `undefined`: Keiner sieht hin. */
    linked(environment: AbsolutePath, checkouts: readonly CheckoutFacts[] | undefined): void {
      forget(environment, 'linked', new Set(checkouts?.map(({ checkout }) => checkout)))
      for (const facts of checkouts ?? []) observe(environment, 'linked', facts)
    },
    dispose(): void {
      for (const entry of tracked.values()) entry.collector.cancel()
      tracked.clear()
      watchers.clear()
    }
  }
}

export type GitEvents = ReturnType<typeof createGitEvents>
