/**
 * Die Token-Blöcke verknüpfter Prototypen im Hauptprozess (design-systems/08,
 * D16, D20, D22, D23, D28, S12). Minimap ersetzt den Block
 * `<style data-design-system>` deterministisch über den Datei-Port, ohne KI
 * und ohne Auftrag. Ziel ist die Quelle des Prototyps unter seiner
 * Quellwurzel (S12: der Worktree der zugeordneten Session, sonst der Ordner
 * des Fensters); die Tokens kommen aus dem Ordner des Fensters (D22).
 *
 * Geschrieben wird nur ohne Session oder bei *frei* (frisch gefragt, unmittelbar
 * davor, und nicht, während die App die Session ändert oder ein Auftrag für
 * Prototyp oder Session wartet oder hinausgeht, N5), immer mit `expect`
 * auf den gelesenen Stand. Sonst und nach einer Ablehnung steht der Prototyp
 * auf „Tokens warten“; die App sieht nach, solange etwas wartet, und schreibt
 * beim nächsten *frei*. Je Prototyp läuft nur ein Versuch zugleich.
 *
 * Nach derselben Regel schreibt es die `tokens.css` neben der Musterseite im
 * Worktree der Session eines Designsystems (S12, D22): Die Musterseite dort
 * verweist auf sie, und den Ordner des Fensters bedient `writeTokens`. Sie
 * entsteht nur, wenn dort eine Musterseite liegt, und meldet kein „Tokens warten“.
 *
 * „Tokens warten“ braucht keinen gespeicherten Stand: Wartend ist, wessen
 * Block nicht dem Block der heutigen, gültigen Tokens gleicht. Ungültige Tokens
 * schreiben nichts und lassen niemanden warten (D20); der letzte gute Block bleibt.
 */
import * as v from 'valibot'
import {
  absolutePathSchema,
  childEntry,
  ROOT_ENTRY,
  type AbsolutePath,
  type EntryPath,
  type SessionId
} from '../../shared/brands'
import { sessionByAnyId, type Session } from '../../shared/session'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { TOKENS_FILE, PREVIEW_FILE } from '../../shared/studio/design-system'
import { isDesignSystemRecord } from '../../shared/studio/design-system-link'
import type { Prototype } from '../../shared/studio/prototype-file'
import { fileSourceRoot } from '../../shared/studio/source-root'
import { placeTokenBlock } from '../../shared/studio/token-block'
import { poll } from '../../shared/util/follow'
import { createSerially } from '../../shared/util/serially'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { StudioAssignments } from '../ports/studio-profile'
import { DESIGN_SYSTEMS_FOLDER, readDesignSystems } from './design-systems-read'
import { readPrototypes } from './read'

/** So groß darf die Quelle eines Prototyps sein, damit Minimap ihren Block schreibt. */
const MAX_PROTOTYPE_BYTES = 4_000_000
const POLL_MS = 1_000
/** So oft versucht die App es nach einer Ablehnung von selbst erneut; danach erst beim nächsten *frei*. */
const RETRIES = 3

/** Der Text der `tokens.css` je Designsystem mit gültigen Tokens. */
type TokensById = ReadonlyMap<string, string>

/**
 * Wie ein Versuch ausging:
 * - `current`: Der Block steht schon so da.
 * - `written`: Minimap hat ihn eben geschrieben.
 * - `waiting`: „Tokens warten“ (Session nicht frei, oder das Schreiben wurde abgelehnt).
 * - `skipped`: Nichts zu tun: kein verknüpfter Prototyp mit Dateiquelle, ungültige
 *   Tokens, Datei fehlt oder liest sich nicht, zwei Blöcke oder einer ohne Ende.
 */
type TokenBlockOutcome = 'current' | 'written' | 'waiting' | 'skipped'

/** Intern: `refused` ist ein „Tokens warten“, nach dem die App von selbst erneut versucht. */
type Attempted = TokenBlockOutcome | 'refused'

type SessionFacts = Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>

export interface TokenBlockParts {
  files: EnvironmentFiles
  /** Die Zuordnung Prototyp → Session (N14). */
  assignments: Pick<StudioAssignments, 'of'>
  sessionsOf(environment: AbsolutePath): Promise<SessionFacts[]>
  /** Der zuletzt gesehene Stand aus `claude agents`, fürs Nachsehen. */
  listedNow(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Mit einer Abfrage, die erst jetzt beginnt; unmittelbar vor dem Schreiben. */
  listedAfresh(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Die App setzt die Session gerade fort oder beendet sie. */
  isChanging(sessionId: SessionId): boolean
  /**
   * Für den Prototyp oder seine Session wartet in diesem Lauf ein Auftrag oder
   * geht gerade hinaus (N5, die Warteschlange der Aufträge): Gleich ist sie nicht mehr frei.
   */
  handoffPending(environment: AbsolutePath, prototypeId: string, sessionId: SessionId | undefined): boolean
  /** Ein Block wurde geschrieben, oder wer wartet, hat sich geändert, ohne dass jemand neu las. */
  changed(environment: AbsolutePath): void
  log: Pick<Logger, 'error'>
  /** Abstand des Nachsehens, solange etwas wartet. */
  pollMs?: number
}

/**
 * Ein verknüpfter Prototyp mit Dateiquelle und dem Block, den er tragen soll
 * (`block`), oder die Datei eines Designsystems mit der `tokens.css` für seinen
 * Worktree (`file`).
 */
interface Target {
  kind: 'block' | 'file'
  environment: AbsolutePath
  prototypeId: string
  path: string
  designSystem: string
  css: string
}

/** Was geschrieben würde, gegen welchen Stand. */
type Planned = { text: string; expect: { version: string } | 'absent' }

const keyOf = (environment: AbsolutePath, prototypeId: string): string => `${environment}\u0000${prototypeId}`

/** Die Prototypen, deren Block Minimap pflegt: verknüpft, mit Dateiquelle, und das Designsystem hat gültige Tokens. */
function targetsOf(environment: AbsolutePath, prototypes: readonly Prototype[], tokens: TokensById): Target[] {
  return prototypes.flatMap((prototype) => {
    const { designSystem, source } = prototype
    const css = designSystem && tokens.get(designSystem.id)
    if (isDesignSystemRecord(prototype) || source?.kind !== 'file' || !designSystem || css === undefined) return []
    return [
      {
        kind: 'block' as const,
        environment,
        prototypeId: prototype.id,
        path: source.path,
        designSystem: designSystem.id,
        css
      }
    ]
  })
}

/** Die Dateien der Designsysteme, deren Session in einem Worktree arbeitet, mit dessen Tokens. */
function worktreeTargetsOf(environment: AbsolutePath, prototypes: readonly Prototype[], tokens: TokensById): Target[] {
  return prototypes.flatMap((prototype) => {
    const id = prototype.designSystem?.id
    const css = id === undefined ? undefined : tokens.get(id)
    const path = id === undefined ? undefined : childEntry(DESIGN_SYSTEMS_FOLDER, id, TOKENS_FILE)
    if (!isDesignSystemRecord(prototype) || css === undefined || !path || !id) return []
    return [{ kind: 'file' as const, environment, prototypeId: prototype.id, path, designSystem: id, css }]
  })
}

/** Die gültigen Tokens der Designsysteme im Ordner des Fensters (D22: ein Worktree zählt nicht). */
export function tokensById(tokens: readonly { id: string; text: string }[]): TokensById {
  return new Map(tokens.map(({ id, text }) => [id, text]))
}

export function createTokenBlocks(parts: TokenBlockParts) {
  const { files, log } = parts
  /** Wer in diesem Lauf wartet, mit dem Block, den er bekommen soll; nur davon sieht die App nach. */
  const waiting = new Map<string, Target>()
  /**
   * Das zuletzt verlangte Ziel je Prototyp, bis es erledigt oder vergessen ist (design-systems/14). Ein
   * Versuch, der noch mit einem älteren läuft, schreibt nicht mehr und stellt es nicht unter die Wartenden.
   */
  const wanted = new Map<string, Target>()
  /** Der laufende Versuch je Prototyp: Nie zwei Schreiber zugleich an einer Datei. */
  const inflight = new Map<string, Promise<TokenBlockOutcome>>()
  /** Abgelehnte Versuche je Prototyp in Folge; sie zeigen sich dem Nachsehen als Änderung, bis `RETRIES`. */
  const refusals = new Map<string, number>()
  /**
   * Der letzte Abgleich je Umgebung: Abgleiche laufen in der Reihenfolge ihrer
   * Aufrufe. Sonst stellte sich einer mit älteren Tokens, dessen Lesen der
   * Prototypen länger dauert, hinter einen späteren und schriebe den alten Block.
   */
  const serially = createSerially()
  let poller: ReturnType<typeof poll> | undefined
  let disposed = false

  const holds = (target: Target): boolean => wanted.get(keyOf(target.environment, target.prototypeId)) === target

  /** Die zugeordnete Session unter ihrer heutigen ID; ohne Zuordnung oder unbekannt keine. */
  async function sessionOf(environment: AbsolutePath, prototypeId: string): Promise<SessionFacts | undefined> {
    const assigned = parts.assignments.of(environment)[prototypeId]
    if (!assigned) return undefined
    return sessionByAnyId(await parts.sessionsOf(environment), assigned)
  }

  /** *Frei*, eben gefragt, und die App ändert sie nicht gerade (D23, wie die Warteschlange der Aufträge). */
  async function isFree(sessionId: SessionId): Promise<boolean> {
    const listed = await parts.listedAfresh(sessionId)
    return listed?.status === 'free' && !parts.isChanging(sessionId)
  }

  /** Der Block in der Quelle des Prototyps. */
  async function planBlock(root: AbsolutePath, entry: EntryPath, target: Target): Promise<Planned | Attempted> {
    const read = await files.readText(root, entry, { maxBytes: MAX_PROTOTYPE_BYTES })
    if ('reason' in read) return 'skipped'
    const placed = placeTokenBlock(read.text, target.designSystem, target.css)
    if ('reason' in placed) return 'skipped'
    return placed.changed ? { text: placed.text, expect: { version: read.version } } : 'current'
  }

  /** Die `tokens.css` im Worktree; fehlt sie, nur neben einer Musterseite. */
  async function planFile(root: AbsolutePath, entry: EntryPath, target: Target): Promise<Planned | Attempted> {
    const read = await files.readText(root, entry)
    if (!('reason' in read))
      return read.text === target.css ? 'current' : { text: target.css, expect: { version: read.version } }
    const preview = childEntry(DESIGN_SYSTEMS_FOLDER, target.designSystem, PREVIEW_FILE)
    if (read.reason !== 'missing' || !preview || (await files.kind(root, preview)) !== 'file') return 'skipped'
    return { text: target.css, expect: 'absent' }
  }

  /** Wo geschrieben wird: die Quellwurzel nach S12; die `tokens.css` nur im Worktree der Session. */
  async function placeOf(target: Target) {
    const session = await sessionOf(target.environment, target.prototypeId)
    const place = fileSourceRoot(target.environment, session)
    const root = v.safeParse(absolutePathSchema, place.root)
    const entry = childEntry(ROOT_ENTRY, ...target.path.split('/'))
    const here = root.success && entry && (target.kind === 'block' || place.where === 'session')
    return here ? { session, root: root.output, entry } : undefined
  }

  async function attemptNow(target: Target): Promise<Attempted> {
    const place = await placeOf(target)
    if (!place) return 'skipped'
    const { session, root, entry } = place
    const planned = await (target.kind === 'block' ? planBlock : planFile)(root, entry, target)
    if (typeof planned === 'string') return planned
    const pending = () => parts.handoffPending(target.environment, target.prototypeId, session?.id)
    if (pending() || (session && !(await isFree(session.id)))) return 'waiting'
    // Unmittelbar vor dem Schreiben, unter der Sperre der Datei, noch einmal: Kam ein Auftrag
    // hinzu oder gilt das Ziel nicht mehr, nichts.
    const written = await files.update(root, entry, () => (pending() || !holds(target) ? undefined : planned.text), {
      expect: planned.expect,
      maxBytes: MAX_PROTOTYPE_BYTES
    })
    // Eine Ablehnung (`changed`, `locked`, …) lässt „Tokens warten“ stehen; der nächste Versuch liest neu.
    if ('reason' in written) return 'refused'
    return written.written ? 'written' : 'waiting'
  }

  /** Für diesen Prototyp ist nichts mehr zu schreiben. */
  function forgetKey(key: string): void {
    wanted.delete(key)
    waiting.delete(key)
    refusals.delete(key)
  }

  /** Merkt, wer wartet, und gibt das Ergebnis nach außen; ein überholtes Ziel ändert daran nichts mehr. */
  function record(target: Target, attempted: Attempted): TokenBlockOutcome {
    if (!holds(target)) return attempted === 'written' ? 'written' : 'skipped'
    const key = keyOf(target.environment, target.prototypeId)
    const outcome = attempted === 'refused' ? 'waiting' : attempted
    if (attempted === 'refused') refusals.set(key, (refusals.get(key) ?? 0) + 1)
    if (outcome === 'waiting') waiting.set(key, target)
    else forgetKey(key)
    syncPoller()
    return outcome
  }

  /** Ein Versuch nach dem anderen je Prototyp; ein späterer wartet auf den laufenden und liest danach neu. */
  function attempt(target: Target): Promise<TokenBlockOutcome> {
    const key = keyOf(target.environment, target.prototypeId)
    wanted.set(key, target)
    const before = inflight.get(key)
    const job = (before ?? Promise.resolve())
      .then(() => attemptNow(target))
      .catch((error: unknown): Attempted => {
        log.error('Studio: Token-Block schreiben', error)
        return 'waiting'
      })
      .then((attempted) => record(target, attempted))
    inflight.set(key, job)
    void job.finally(() => {
      if (inflight.get(key) === job) inflight.delete(key)
    })
    return job
  }

  /** Was sich an den Sessions der Wartenden zeigt; ändert es sich, versucht die App zu schreiben. */
  async function look(): Promise<string> {
    const seen: string[] = []
    for (const [key, target] of waiting) {
      const session = await sessionOf(target.environment, target.prototypeId).catch(() => undefined)
      const listed = session && (await parts.listedNow(session.id).catch(() => undefined))
      const refused = Math.min(refusals.get(key) ?? 0, RETRIES + 1)
      const handoff = parts.handoffPending(target.environment, target.prototypeId, session?.id)
      const changing = session && parts.isChanging(session.id)
      seen.push(`${key}:${session?.id}:${listed?.status}:${changing}:${handoff}:${refused}`)
    }
    return seen.join('|')
  }

  async function retryWaiting(): Promise<boolean> {
    const touched = new Set<AbsolutePath>()
    for (const [key, target] of [...waiting]) {
      // Läuft schon ein Versuch, kommt dessen Ergebnis; kein zweiter Schreiber. Und während der
      // Versuche davor kann das Ziel vergessen oder ersetzt worden sein.
      if (inflight.has(key) || waiting.get(key) !== target) continue
      const outcome = await attempt(target)
      if (outcome !== 'waiting') touched.add(target.environment)
    }
    for (const environment of touched) parts.changed(environment)
    return true
  }

  function syncPoller(): void {
    if (waiting.size && !poller && !disposed) {
      poller = poll({
        look,
        apply: () => retryWaiting(),
        ms: parts.pollMs ?? POLL_MS,
        failed: (error) => log.error('Studio: Token-Block schreiben', error)
      })
    } else if (!waiting.size && poller) {
      poller.close()
      poller = undefined
    }
  }

  /** Vergisst die Ziele der Umgebung, die keinen Block mehr bekommen (Verknüpfung weg, Tokens ungültig). */
  function forgetOthers(environment: AbsolutePath, kept: ReadonlySet<string>): void {
    for (const [key, target] of wanted)
      if (target.environment === environment && !kept.has(target.prototypeId)) forgetKey(key)
    syncPoller()
  }

  /** Vergisst einen Prototyp, der keinen Block mehr bekommt. */
  function forget(environment: AbsolutePath, prototypeId: string): void {
    forgetKey(keyOf(environment, prototypeId))
    syncPoller()
  }

  /** Ein Abgleich der Umgebung; `sync` reiht ihn hinter den vorigen. */
  async function syncNow(environment: AbsolutePath, tokens: TokensById, worktreeTokens: TokensById): Promise<string[]> {
    const prototypes = await readPrototypes(files, environment)
    const targets = [
      ...targetsOf(environment, prototypes, tokens),
      ...worktreeTargetsOf(environment, prototypes, worktreeTokens)
    ]
    forgetOthers(environment, new Set(targets.map(({ prototypeId }) => prototypeId)))
    const waits: string[] = []
    for (const target of targets)
      if ((await attempt(target)) === 'waiting' && target.kind === 'block') waits.push(target.prototypeId)
    return waits
  }

  return {
    /**
     * Bringt die Blöcke aller verknüpften Prototypen der Umgebung auf die
     * gültigen Tokens `tokens` (nach jedem Lesen der Designsysteme), dazu die
     * `tokens.css` in den Worktrees mit `worktreeTokens`. Gibt die IDs der
     * Prototypen zurück, die auf „Tokens warten“ stehen. Abgleiche einer
     * Umgebung laufen nacheinander, in der Reihenfolge der Aufrufe.
     */
    sync(environment: AbsolutePath, tokens: TokensById, worktreeTokens: TokensById = new Map()): Promise<string[]> {
      return serially(environment, () => syncNow(environment, tokens, worktreeTokens))
    },

    /**
     * Bringt den Block eines Prototyps auf die Tokens seines Designsystems,
     * etwa gleich nach dem Verknüpfen oder Wechseln (D28: „ersetzt sofort“).
     * Liest Prototyp und Tokens selbst; meldet danach `changed`.
     */
    async syncPrototype(environment: AbsolutePath, prototypeId: string): Promise<TokenBlockOutcome> {
      const read = await readDesignSystems({ files, worktreeOf: async () => undefined }, environment)
      const prototypes = (await readPrototypes(files, environment)).filter(({ id }) => id === prototypeId)
      const [target] = targetsOf(environment, prototypes, tokensById(read.tokens))
      const outcome = target ? await attempt(target) : 'skipped'
      if (!target) forget(environment, prototypeId)
      parts.changed(environment)
      return outcome
    },

    /** Vergisst die Wartenden einer Umgebung, die kein Fenster mehr zeigt; das nächste Zeigen liest neu. */
    forgetEnvironment(environment: AbsolutePath): void {
      forgetOthers(environment, new Set())
    },

    dispose(): void {
      disposed = true
      poller?.close()
      poller = undefined
      waiting.clear()
      refusals.clear()
    }
  }
}

export type TokenBlocks = ReturnType<typeof createTokenBlocks>
