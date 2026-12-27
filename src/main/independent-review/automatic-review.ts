import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { providerId } from '../../shared/sessions/native-values'
import { columnOf, isReviewColumn, isOpenWork } from '../../shared/workflow/board'
import type { Ticket, WorkflowConfig } from '../../shared/workflow/model'
import type { IndependentState, IndependentSwitch } from '../../shared/workflow/independent-review'
import type { ReviewProfile } from '../ports/review-profile'
import type { NativeSessions } from '../sessions'
import { reviewKey as key } from '../ports/review-profile'

type Material = { brief: string; head: string; revision: string; binary?: readonly string[] }
type Report = Extract<Awaited<ReturnType<NativeSessions['review']>>, { value: unknown }>['value']

/** Nicht gezeigte binäre Dateien sind nie geprüft, auch wenn die Antwort sie nicht nennt. */
function withBinary(report: Report, binary: readonly string[]): Report {
  const missing = binary.filter((path) => !report.unchecked.some((line) => line.includes(path)))
  return { ...report, unchecked: [...report.unchecked, ...missing.map((path) => `${path}: binary`)].slice(0, 100) }
}
interface Parts {
  reviewProfile: ReviewProfile
  finding?: (root: AbsolutePath, path: string) => void
  review: NativeSessions['review']
  material: (root: AbsolutePath, ticket: Ticket) => Promise<Material | undefined>
  notify: (root: AbsolutePath, path: string) => void
  /** Die Version der installierten CLI; `undefined` ohne Freigabe oder ohne erkennbare Version. */
  cliVersion?: (root: AbsolutePath) => Promise<string | undefined>
  /** Das heutige Konto des Review-Anbieters; `undefined`, wenn es nicht bekannt ist (77.3). */
  account?: (root: AbsolutePath) => Promise<string | undefined>
  /** Das Standardkonto des Ordners, in dem die Review läuft (mehrere-konten/08); ohne eins läuft keine. */
  provider: (root: AbsolutePath) => string | undefined
  now?: () => number
}
const empty = { state: 'idle', head: null, report: null } as const
/** Nach einer abgelehnten CLI-Version höchstens so oft nachsehen, ob eine andere installiert ist. */
export const VERSION_PROBE_MS = 5 * 60 * 1000

function phase(item: Ticket, config: WorkflowConfig) {
  if (!isOpenWork(item) || !['task', 'bug'].includes(item.type)) return
  const col = columnOf(item, config)
  if (isReviewColumn(col, config)) return 'review'
  if (col === config.mapping.claimed || col === config.sessionTarget) return 'build'
  return
}

/**
 * Bericht und Abbruch hängen an der Code-Fassung (`revision` aus `review-material.ts`), nicht am
 * Ticket: Ein Kommentar oder eine übernommene Empfehlung macht den Bericht nicht veraltet. Ein
 * Wechsel des Anbieterkontos schon (77.3): Der Bericht bleibt mit seiner Herkunft lesbar, gilt aber
 * nicht mehr als aktueller Nachweis. Ein unbekanntes Konto oder ein Eintrag ohne Konto beweist keinen Wechsel.
 * Ein Lauf startet beim Übergang in die Prüfspalte; nach einer abgelehnten CLI-Version auch,
 * sobald eine andere Version installiert ist. Nur ein fertiger Bericht sperrt dieselbe Fassung.
 */
export function createAutomaticReview({
  reviewProfile,
  review,
  material,
  notify,
  finding,
  cliVersion,
  account,
  provider,
  now = Date.now
}: Parts) {
  const store = reviewProfile.independent(now)
  const last = new Map<AbsolutePath, Map<string, Ticket>>()
  const running = new Map<string, AbortController>()
  const revisions = new Map<string, string>()
  const failed = new Set<string>()
  const probed = new Map<AbsolutePath, number>()

  function set(root: AbsolutePath, on: boolean): IndependentSwitch {
    if (!on) for (const path of last.get(root)?.keys() ?? []) running.get(key(root, path))?.abort()
    const result = store.setEnabled(root, on)
    if (!('reason' in result)) notify(root, '')
    return result
  }

  async function read(root: AbsolutePath, path: string): Promise<IndependentState> {
    const id = key(root, path)
    const state = { ...empty, enabled: store.enabled(root) }
    if (running.has(id)) return { ...state, state: 'running' }
    const saved = store.read(root, path)
    if (!saved.ok || failed.has(id)) return { ...state, state: 'unavailable' }
    if (!saved.value) return state
    const { head, revision, report, reason } = saved.value
    if (reason === 'incompatible') return { ...state, head, state: 'unsupported' }
    if (!report || report.revision !== revision) return { ...state, head, state: 'incomplete' }
    const current = last.get(root)?.get(path)
    const live = current && (await material(root, current))
    if (live?.revision !== revision) return { ...state, head, report, state: 'stale' }
    if (await otherAccount(root, saved.value.account)) return { ...state, head, report, state: 'stale' }
    return { ...state, head: live.head, report, state: report.unchecked.length ? 'incomplete' : 'complete' }
  }

  async function otherAccount(root: AbsolutePath, before: string | undefined) {
    if (before === undefined || !account) return false
    const current = await account(root)
    return current !== undefined && current !== before
  }

  async function unsupported(root: AbsolutePath, path: string, { head, revision }: Material) {
    probed.set(root, now())
    const version = await cliVersion?.(root)
    store.write(root, path, { head, revision, report: null, reason: 'incompatible', cliVersion: version ?? null })
  }

  async function reviewOnce(
    root: AbsolutePath,
    item: Ticket,
    input: Material,
    signal: AbortSignal,
    allowed: () => boolean
  ) {
    const { brief, revision, head } = input
    const instance = v.safeParse(providerId, provider(root))
    if (!instance.success) return
    const reviewer = await account?.(root)
    const result = await review(root, {
      providerId: instance.output,
      model: 'default',
      brief,
      revision,
      reads: [],
      signal,
      allowed
    })
    if ('reason' in result) {
      if (result.reason === 'incompatible' && allowed()) await unsupported(root, item.path, input)
      return
    }
    if (result.value.revision !== revision || !allowed()) return
    const current = await material(root, item)
    if (!allowed() || current?.revision !== revision) return
    const done = withBinary(result.value, input.binary ?? [])
    store.write(root, item.path, { head, revision, report: done, ...(reviewer !== undefined && { account: reviewer }) })
    if (result.value.verdict.verdict === 'return') finding?.(root, item.path)
  }

  async function run(root: AbsolutePath, item: Ticket) {
    const id = key(root, item.path)
    if (running.has(id)) return
    const controller = new AbortController()
    running.set(id, controller)
    failed.delete(id)
    const { signal } = controller
    const allowed = () =>
      !signal.aborted && store.enabled(root) && last.get(root)?.get(item.path)?.worktree === item.worktree
    try {
      const input = await material(root, item)
      if (!input || !allowed()) {
        failed.add(id)
        return
      }
      const { revision, head } = input
      if (store.done(root, item.path, revision)) return
      // Ohne Bericht sperrt der Eintrag nichts: Ein abgebrochener Lauf wiederholt sich beim nächsten Anlass.
      if (!store.write(root, item.path, { head, revision, report: null })) return
      revisions.set(id, revision)
      notify(root, item.path)
      await reviewOnce(root, item, input, signal, allowed)
    } catch {
      failed.add(id)
    } finally {
      running.delete(id)
      revisions.delete(id)
      notify(root, item.path)
    }
  }

  /** Nach einer abgelehnten CLI-Version: neu prüfen, sobald eine andere installiert ist. */
  async function retryUnsupported(root: AbsolutePath, items: Ticket[]) {
    if (!cliVersion || !store.enabled(root)) return []
    const waiting = items.flatMap((item) => {
      const saved = store.read(root, item.path)
      return saved.ok && saved.value?.reason === 'incompatible' && !running.has(key(root, item.path))
        ? [{ item, version: saved.value.cliVersion }]
        : []
    })
    const at = probed.get(root)
    if (!waiting.length || (at !== undefined && now() - at < VERSION_PROBE_MS)) return []
    probed.set(root, now())
    const version = await cliVersion(root)
    if (version === undefined) return []
    return waiting.filter((entry) => entry.version !== version).map(({ item }) => run(root, item))
  }

  async function observe(root: AbsolutePath, tickets: Ticket[], config: WorkflowConfig) {
    const before = last.get(root)
    const current = new Map<string, Ticket>(tickets.map((item) => [item.path, item]))
    last.set(root, current)
    const work = []
    for (const [path, previous] of before ?? []) {
      const item = current.get(path)
      // Ein Kommentar im Ticket bricht nicht ab; ein anderer Worktree oder das Verlassen der Prüfspalte schon.
      if (!item || item.worktree !== previous.worktree || phase(item, config) !== 'review')
        running.get(key(root, path))?.abort()
      if (item && phase(previous, config) === 'build' && phase(item, config) === 'review' && store.enabled(root))
        work.push(run(root, item))
    }
    const reviewing = tickets.filter((item) => phase(item, config) === 'review')
    work.push(...(await retryUnsupported(root, reviewing)))
    await Promise.all(work)
  }
  function recheck(root: AbsolutePath) {
    for (const [path, item] of last.get(root) ?? []) {
      const id = key(root, path)
      const controller = running.get(id)
      const revision = revisions.get(id)
      if (!controller || !revision) continue
      void material(root, item)
        .then((current) => {
          if (current?.revision !== revision) controller.abort()
        })
        .catch(() => controller.abort())
    }
    notify(root, '')
  }
  function dispose() {
    for (const run of running.values()) run.abort()
    last.clear()
    store.forget()
  }
  return { read, set, observe, recheck, dispose }
}
