/**
 * Ergebnisse der Aufträge (design-studio/18, Q15, N3, N11, S5, S8): beobachtet
 * `handoffs/` im Ordner des Fensters und in jedem aktiven Worktree, an dessen
 * Session ein Auftrag ging, sammelt etwa 200 ms und liest die Dateien über
 * ihre ID. Sieht nach, wie der Lauf nach dem Senden ausgeht, und setzt
 * Rückmeldungen mit Ergebnis oder nach einem erfolgreichen Lauf einmal auf
 * „Zur Prüfung“ (`update` mit `expect`); ein „Übernehmen“-Auftrag setzt mit
 * seinem Ergebnis den `guidance_hash` des Prototyps (design-systems/09). In die Auftragsdatei schreibt die App
 * nie (S8); Ausgang und was schon zur Prüfung ging, stehen im Journal (S5).
 */
import { join } from 'node:path'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sessionByAnyId, type Session } from '../../shared/session'
import type { HandoffRecord } from '../../shared/studio/handoff'
import {
  appliesGuidance,
  awaitsOutcome,
  handoffRoots,
  notesToReview,
  outcomeAfter
} from '../../shared/studio/handoff-review'
import type { AgentReport, HandoffBodyWords, HandoffView } from '../../shared/studio/handoff-result'
import { follow, poll } from '../../shared/util/follow'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import { setAppliedHash } from './design-system-prototype'
import { createHandoffReader, HANDOFF_FILE, HANDOFFS_FOLDER } from './handoff-read'
import type { HandoffJournal } from '../ports/studio-profile'
import { readNoteText } from './note-file'
import { changeNote } from './note-write'
import { noteEntry } from './notes'

/** So lange sammelt die App Änderungen, bevor sie neu liest (Spike 07 §3.3). */
const HANDOFFS_COLLECT_MS = 200
const HOLD_MS = 1_000
/** Abstand des Nachsehens nach dem Ausgang eines Laufs. */
const POLL_MS = 1_000
/** So viele Aufträge je Umgebung liest die App höchstens, die jüngsten. */
const MAX_READ = 50
/** So oft liest die App von selbst neu, wenn das Setzen des Hashes am Stand der Datei scheiterte. */
const HASH_RETRIES = 3

type SessionFacts = Pick<Session, 'id' | 'replaces' | 'status' | 'worktree' | 'worktreeRemoved' | 'lastTurnInterrupted'>

interface HandoffResultsParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  journal: HandoffJournal
  sessionsOf(environment: AbsolutePath): Promise<SessionFacts[]>
  /** Endet der letzte Zug der Session mit einem Abbruch, frisch aus dem Transkript gelesen? Unlesbar: `false`. */
  interruptedNow(session: SessionId): Promise<boolean>
  words(): readonly HandoffBodyWords[]
  /** Journal oder Dateien einer Umgebung haben einen neuen Stand. */
  changed(environment: AbsolutePath): void
  log: Pick<Logger, 'error'>
  /** Wartet zwischen zwei Leseversuchen; im Test sofort. */
  wait?: (ms: number) => Promise<void>
  pollMs?: number
}

/** Zählt ein Ereignis an diesem Pfad? Nur Aufträge nach dem ID-Muster und der Ordner selbst. */
const counts = (folder: string, path: string): boolean =>
  path === folder || HANDOFF_FILE.test(path.split(/[\\/]/).pop()!)

/**
 * Setzt eine Rückmeldung von „offen“ auf „Zur Prüfung“, gegen den eben
 * gelesenen Stand. `true`: erledigt (gesetzt, schon anders als offen, gelöscht
 * oder neuere Fassung); `false`: noch einmal beim nächsten Lesen.
 */
async function markInReview(files: EnvironmentFiles, environment: AbsolutePath, id: string): Promise<boolean> {
  const entry = noteEntry(id)
  if (!entry) return true
  const read = await files.readText(environment, entry)
  if ('reason' in read) return read.reason === 'missing'
  const parsed = readNoteText(read.text)
  if ('reason' in parsed) return false
  if (parsed.kind === 'newer' || parsed.note.review !== 'open') return true
  const written = await changeNote(files, environment, id, read.version, { review: 'in-review' })
  return 'ok' in written
}

class HandoffsOfEnvironment implements Disposable {
  private watches = new Map<AbsolutePath, FileWatch>()
  private closed = false
  private shown: HandoffView[] = []
  /** Aufträge, deren Hash sich nicht setzen ließ (`changed`), mit der Zahl der Versuche; das Nachsehen liest dann neu. */
  private readonly hashFailures = new Map<string, number>()
  private readonly reader: ReturnType<typeof createHandoffReader>
  private readonly snapshot = follow<{ views: HandoffView[]; records: HandoffRecord[] }>({
    read: () => this.read(),
    same: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    publish: ({ views }) => {
      this.shown = views
      this.parts.changed(this.environment)
    },
    collectMs: HANDOFFS_COLLECT_MS,
    holdMs: HOLD_MS,
    failed: (error) => this.parts.log.error('Aufträge lesen', error)
  })
  private readonly runs: ReturnType<typeof poll>

  private readonly environment: AbsolutePath
  private readonly parts: HandoffResultsParts
  constructor(environment: AbsolutePath, parts: HandoffResultsParts) {
    this.environment = environment
    this.parts = parts
    this.reader = createHandoffReader({
      files: parts.files,
      words: parts.words,
      ...(parts.wait && { wait: parts.wait })
    })
    this.runs = poll({
      look: () => this.look(),
      apply: async () => {
        await this.snapshot.now()
        return true
      },
      ms: parts.pollMs ?? POLL_MS,
      failed: (error) => parts.log.error('Lauf eines Auftrags', error)
    })
    void this.snapshot.refresh()
  }

  get views(): HandoffView[] {
    return this.shown
  }

  touch(): void {
    this.snapshot.touch()
  }

  refresh(): Promise<void> {
    return this.snapshot.now()
  }

  /** Was sich an den Sessions gesendeter Aufträge zeigt; ändert es sich, liest die App neu. */
  private async look(): Promise<string> {
    const retries = [...this.hashFailures]
      .filter(([, failed]) => failed <= HASH_RETRIES)
      .map(([id, failed]) => `${id}:hash:${failed}`)
    const waiting = this.parts.journal.of(this.environment).filter(awaitsOutcome)
    if (!waiting.length) return retries.join('|')
    const sessions = await this.parts.sessionsOf(this.environment)
    const runs = waiting.map(({ id, session }) => `${id}:${sessionByAnyId(sessions, session)?.status}`)
    return [...runs, ...retries].join('|')
  }

  /**
   * Endete der letzte Zug mit einem Abbruch (N11)? Beim Übergang von *läuft*
   * nach *frei* liest die App das Transkript frisch: Die Liste kann *frei*
   * schon zeigen, bevor ihre Zusammenfassung die Marke des Abbruchs kennt.
   */
  private async interrupted(record: HandoffRecord, seen: SessionFacts | undefined): Promise<boolean> {
    if (seen?.lastTurnInterrupted) return true
    if (!seen || record.outcome !== 'running' || seen.status !== 'free') return false
    return this.parts.interruptedNow(seen.id).catch(() => false)
  }

  private async read(): Promise<{ views: HandoffView[]; records: HandoffRecord[] }> {
    const { journal } = this.parts
    const sessions = await this.parts.sessionsOf(this.environment)
    for (const record of journal.of(this.environment).filter(awaitsOutcome)) {
      const seen = sessionByAnyId(sessions, record.session)
      const outcome = outcomeAfter(record.outcome, seen?.status, await this.interrupted(record, seen))
      if (outcome !== record.outcome) journal.patch(this.environment, record.id, (now) => ({ ...now, outcome }))
    }
    const shown = journal
      .of(this.environment)
      .filter(({ state }) => state !== 'discarded')
      .slice(0, MAX_READ)
    const roots = handoffRoots(this.environment, shown, sessions)
    this.watch(roots)
    const views = await this.reader.read(
      shown.map(({ id }) => id),
      roots
    )
    for (const [index, record] of shown.entries()) await this.review(record, views[index]?.result)
    return { views, records: journal.of(this.environment) }
  }

  /**
   * Rückmeldungen auf „Zur Prüfung“, jede einmal; was gesetzt ist, merkt sich
   * das Journal. Ein „Übernehmen“ setzt mit seinem Ergebnis einmal den Hash,
   * für den es ging (design-systems/09, D17).
   */
  private async review(record: HandoffRecord, result: AgentReport | undefined): Promise<void> {
    if (appliesGuidance(record, result)) await this.applyHash(record)
    const done: string[] = []
    for (const note of notesToReview(record, result))
      if (await markInReview(this.parts.files, this.environment, note)) done.push(note)
    if (done.length)
      this.parts.journal.patch(this.environment, record.id, (now) => ({
        ...now,
        reviewed: [...new Set([...(now.reviewed ?? []), ...done])]
      }))
  }

  /** Setzt den Hash eines „Übernehmen“; scheitert es am Stand der Datei, versucht das Nachsehen es erneut. */
  private async applyHash(record: HandoffRecord): Promise<void> {
    if (!(await setAppliedHash(this.parts.files, this.environment, record))) {
      this.hashFailures.set(record.id, (this.hashFailures.get(record.id) ?? 0) + 1)
      return
    }
    this.hashFailures.delete(record.id)
    this.parts.journal.patch(this.environment, record.id, (now) =>
      now.apply ? { ...now, apply: { ...now.apply, applied: true } } : now
    )
  }

  /** Beobachtet `handoffs/` in genau diesen Ordnern, Tiefe 0. */
  private watch(roots: readonly AbsolutePath[]): void {
    // Schloss das Fenster, während `read` noch las, hielte ein neuer Wächter den Ordner fest, bis die App endet.
    if (this.closed) return
    for (const [root, watch] of this.watches)
      if (!roots.includes(root)) {
        watch.close()
        this.watches.delete(root)
      }
    for (const root of roots) {
      if (this.watches.has(root)) continue
      const folder = join(root, ...HANDOFFS_FOLDER.split('/'))
      const watch = this.parts.watcher.watch(folder, { depth: 0 }, (event) => {
        if (event.kind === 'error') this.parts.log.error(`Beobachten von ${folder}`, event.message)
        else if (event.kind === 'rescan' || (event.kind === 'touched' && counts(folder, event.path))) this.touch()
      })
      this.watches.set(root, watch)
    }
  }

  dispose(): void {
    this.closed = true
    this.snapshot.close()
    this.runs.close()
    for (const watch of this.watches.values()) watch.close()
    this.watches.clear()
  }
}

/** Die Ergebnisse je Umgebung, solange ein Fenster sie zeigt. */
export function createHandoffResults(parts: HandoffResultsParts) {
  const environments = new Map<AbsolutePath, HandoffsOfEnvironment>()
  const of = (environment: AbsolutePath): HandoffsOfEnvironment => {
    const existing = environments.get(environment)
    if (existing) return existing
    const created = new HandoffsOfEnvironment(environment, parts)
    environments.set(environment, created)
    return created
  }
  return {
    /** Ein Fenster zeigt die Aufträge dieser Umgebung. */
    show: (environment: AbsolutePath): void => void of(environment),
    /** Was in den Dateien der Aufträge steht, wie zuletzt gelesen. */
    views: (environment: AbsolutePath): HandoffView[] => environments.get(environment)?.views ?? [],
    /** Das Journal hat sich geändert: gesammelt neu lesen. */
    touch: (environment: AbsolutePath): void => environments.get(environment)?.touch(),
    refresh: (environment: AbsolutePath): Promise<void> =>
      environments.get(environment)?.refresh() ?? Promise.resolve(),
    /** Nur noch diese Umgebungen beobachten; die übrigen enden. */
    keep(shown: ReadonlySet<AbsolutePath>): void {
      for (const [environment, watch] of environments)
        if (!shown.has(environment)) {
          watch.dispose()
          environments.delete(environment)
        }
    },
    dispose(): void {
      for (const watch of environments.values()) watch.dispose()
      environments.clear()
    }
  }
}

export type HandoffResults = ReturnType<typeof createHandoffResults>
