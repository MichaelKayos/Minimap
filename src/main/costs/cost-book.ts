/**
 * Das lokale Kostenbuch (kosten/05): je Umgebung der Stand des Lesens aus den
 * Transkripten (kosten/02) mit den Summen je Session, in einer App-Datei
 * (`cost-book-file.ts`). Die Summen bleiben, wenn Claude Code alte Transkripte
 * löscht; beim nächsten Start liest der Port nur, was seit dem gespeicherten
 * Stand dazukam.
 *
 * Je Umgebung läuft höchstens ein Lesen; wer währenddessen fragt, bekommt das
 * nächste, und alle, die bis zu dessen Beginn fragen, dasselbe. Geschrieben wird
 * nur, wenn sich etwas änderte, und höchstens alle `saveEveryMs`: Die Seiten von
 * kosten/07 fragen bis zu einmal je Sekunde, und die Datei ist einige MB groß.
 * Was dazwischen nicht gespeichert ist, liest der Port nach einem Absturz noch
 * einmal, denn Stelle und Summen stehen immer zusammen in der Datei. `flush`
 * (beim Abbau) schreibt den Rest.
 *
 * Ist die Datei kaputt, wird sie aus den Transkripten neu aufgebaut, mit
 * `rebuiltAt` für den Hinweis; die kaputte bleibt als Sicherung (Port `CostProfile`).
 * Ist sie gerade nicht lesbar, wird gelesen, aber nicht geschrieben, und der
 * nächste Aufruf versucht es wieder. Eine Datei einer neueren Fassung bleibt
 * unverändert.
 */
import {
  environmentUsage,
  type SessionUsage,
  type UsageScope,
  type UsageState
} from '../../shared/claude-data/usage-session'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { CostProfile, SessionLinks, CostBookContent } from '../ports/cost-profile'
import type { Logger } from '../ports/logger'
import type { UsageTranscripts } from '../ports/usage-transcripts'
import { sameReading } from './same-reading'

/**
 * `stored`: Der Stand steht im Kostenbuch (oder kommt beim nächsten Schreiben
 * hinein). `unavailable`: Die Datei ist gerade nicht lesbar; die Zahlen kommen
 * nur aus den Transkripten, gelöschte fehlen. `newer`: Die Datei stammt von
 * einer neueren Fassung der App und bleibt unverändert.
 */
type CostBookStatus = 'stored' | 'unavailable' | 'newer'

export interface CostBookRead {
  /** Die Sessions der Umgebung (`environmentUsage`), auch die mit gelöschtem Transkript. */
  sessions: SessionUsage[]
  /** Die zuletzt bekannten Tickets, Features und Epics je Session-ID. */
  links: Record<string, SessionLinks>
  book: CostBookStatus
  /** Wann das Kostenbuch neu aufgebaut wurde, weil die Datei kaputt war. */
  rebuiltAt?: string
  /** Die Zeitzone der Kalendertage in `sessions` (kosten/06 rechnet „heute“ darin). */
  timeZone: string
}

interface CostBookParts {
  costProfile: Pick<CostProfile, 'readBook' | 'saveBook'>
  usage: UsageTranscripts
  /** Die Ordner der Worktrees der Umgebung, auch entfernter: Ihre Transkripte zählen mit. */
  worktreesOf(environment: string): readonly string[]
  platform: PathPlatform
  /** IANA-Zeitzone für die Kalendertage. */
  timeZone(): string
  log: Pick<Logger, 'info' | 'warn'>
  now(): Date
  /** Höchstens so oft wird die Datei geschrieben; Vorgabe 15 s. */
  saveEveryMs?: number
}

/** Der Stand einer Umgebung im Speicher. */
interface Book {
  environment: string
  /** Die Datei ist gelesen (oder war kaputt); vorher gilt `state` nur für dieses Lesen. */
  loaded: boolean
  status: CostBookStatus
  state: UsageState
  links: Record<string, SessionLinks>
  rebuiltAt?: string
  dirty: boolean
  /** Der Ordner ist weg (`forget`): Auch ein Lesen, das noch läuft, schreibt nichts mehr. */
  forgotten?: true
  savedAt?: number
  /** Das Lesen, das als nächstes beginnt; Aufrufe bis dahin bekommen es. */
  next?: Promise<CostBookRead>
  /** Das zuletzt angestoßene Lesen. */
  tail: Promise<unknown>
}

const SAVE_EVERY_MS = 15_000

const sameLinks = (a: SessionLinks | undefined, b: SessionLinks) =>
  a !== undefined &&
  JSON.stringify([a.tickets, a.features, a.epics]) === JSON.stringify([b.tickets, b.features, b.epics])

export function createCostBook(parts: CostBookParts) {
  const { costProfile, usage, log, now, saveEveryMs = SAVE_EVERY_MS } = parts
  const books = new Map<string, Book>()

  function bookOf(environment: string): Book {
    const file = folderKey(environment, parts.platform)
    const known = books.get(file)
    if (known) return known
    const book: Book = {
      environment,
      loaded: false,
      status: 'unavailable',
      state: { sessions: {} },
      links: {},
      dirty: false,
      tail: Promise.resolve()
    }
    books.set(file, book)
    return book
  }

  /** Liest die Datei, solange sie noch nicht gelesen ist. */
  function load(book: Book): void {
    if (book.loaded) return
    const stored = costProfile.readBook(book.environment)
    if (stored.ok) take(book, stored.value, 'entries')
    else if (stored.reason === 'io') {
      log.warn('cost-book.read', { reason: stored.reason })
      book.status = 'unavailable'
    } else if (stored.reason === 'unsupported-version') {
      log.info('cost-book.newer-version', {})
      book.loaded = true
      book.status = 'newer'
    } else take(book, { content: { sessions: {}, links: {} }, dropped: true }, stored.reason)
  }

  /** Übernimmt den gelesenen Inhalt; was nur im Speicher gelesen wurde, weicht ihm, Zuordnungen kommen dazu. */
  function take(
    book: Book,
    { content, dropped }: { content: CostBookContent; dropped: boolean },
    reason: string
  ): void {
    book.loaded = true
    book.status = 'stored'
    book.state = { sessions: content.sessions }
    book.links = { ...content.links, ...book.links }
    if (content.rebuiltAt !== undefined) book.rebuiltAt = content.rebuiltAt
    if (!dropped) return
    log.info('cost-book.rebuilt', { reason })
    book.rebuiltAt = now().toISOString()
    book.dirty = true
  }

  function save(book: Book): void {
    if (book.forgotten || book.status !== 'stored' || !book.dirty) return
    const result = costProfile.saveBook(book.environment, {
      sessions: book.state.sessions,
      links: book.links,
      ...(book.rebuiltAt === undefined ? {} : { rebuiltAt: book.rebuiltAt })
    })
    if (result === 'io') {
      log.warn('cost-book.save', { reason: 'io' })
      return
    }
    if (result === 'newer') {
      book.status = 'newer'
      return
    }
    book.dirty = false
    book.savedAt = now().getTime()
  }

  function saveWhenDue(book: Book): void {
    if (book.savedAt === undefined || now().getTime() - book.savedAt >= saveEveryMs) save(book)
  }

  function scopeOf(environment: string): UsageScope {
    return {
      environment,
      worktrees: parts.worktreesOf(environment),
      platform: parts.platform,
      timeZone: parts.timeZone()
    }
  }

  function view(book: Book, scope: UsageScope): CostBookRead {
    return {
      sessions: environmentUsage(book.state, scope),
      links: { ...book.links },
      book: book.status,
      timeZone: scope.timeZone,
      ...(book.rebuiltAt === undefined ? {} : { rebuiltAt: book.rebuiltAt })
    }
  }

  async function run(book: Book): Promise<CostBookRead> {
    load(book)
    const scope = scopeOf(book.environment)
    const previous = book.state
    const next = await usage.read(scope, previous)
    // Kam inzwischen der gespeicherte Stand (`noteLinks` las die Datei), gilt dieses Lesen nicht.
    if (book.state !== previous) return view(book, scope)
    if (!sameReading(previous, next)) book.dirty = true
    book.state = next
    saveWhenDue(book)
    return view(book, scope)
  }

  return {
    /**
     * Liest weiter, was seit dem gespeicherten Stand in den Transkripten der
     * Umgebung dazukam, speichert es und gibt die Sessions zurück. Wirft nicht.
     */
    refresh(environment: string): Promise<CostBookRead> {
      const book = bookOf(environment)
      if (book.next) return book.next
      const next = book.tail.then(() => {
        delete book.next
        return run(book)
      })
      book.next = next
      book.tail = next.catch(() => undefined)
      return next
    },
    /**
     * Merkt sich die Tickets, Features und Epics der genannten Sessions; die
     * übrigen behalten ihre. Geschrieben wird mit dem nächsten fälligen Speichern.
     */
    noteLinks(environment: string, links: Record<string, SessionLinks>): void {
      const book = bookOf(environment)
      load(book)
      const changed = Object.entries(links).filter(([id, entry]) => !sameLinks(book.links[id], entry))
      if (!changed.length) return
      for (const [id, entry] of changed) book.links[id] = structuredClone(entry)
      book.dirty = true
      saveWhenDue(book)
    },
    /** Die Daten dieser Ordner verschwinden gerade (sandbox-projekt): Keine Datei entsteht durch spätes Schreiben neu. */
    forget(inside: (environment: string) => boolean): void {
      for (const [key, book] of books) {
        if (!inside(book.environment)) continue
        book.forgotten = true
        books.delete(key)
      }
    },
    /** Schreibt, was noch nicht gespeichert ist; auch beim Abbau. */
    flush,
    dispose: flush
  }

  function flush(): void {
    for (const book of books.values()) save(book)
  }
}

export type CostBook = ReturnType<typeof createCostBook>
