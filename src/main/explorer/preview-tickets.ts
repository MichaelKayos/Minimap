/**
 * Tickets der HTML-Vorschau (Spec 4.1): Ein Ticket ist ein zufälliger, nicht
 * erratbarer Wert für ein Feld eines Fensters und ihre Datei. Die Adresse
 * des Rahmens trägt nur das Ticket und eine Version; wer es nicht kennt, bekommt
 * nichts. Es gilt, bis der Aussteller es beendet (Wechsel der Datei, Ende des
 * Fensters).
 *
 * Laden darf nur die zuletzt ausgegebene Version, und die höchstens
 * `LOADS_PER_VERSION`-mal je Zeitfenster: Eine Seite, die sich selbst neu lädt
 * (`location.reload`, eine eigene Version an der Adresse), liest die Datei so
 * nicht ohne Ende neu (Spec 4.4).
 *
 * Die Tabelle baut der Zusammenbau einmal (`app/compose.ts`) und reicht sie an
 * die Vorschau und an das Schema, nicht als Zustand auf Modulebene (architecture/65).
 */
import { frameAddressOf, frameUrl, type PreviewTicket } from '../../shared/preview-frame'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { PaneId } from '../../shared/pane'
import { rateLimit } from '../diagnostics'
import type { Disposable } from '../ports/disposable'

/** Was ein Ticket zeigt: diese Datei der Umgebung in diesem Feld. */
export interface TicketTarget {
  environmentPath: AbsolutePath
  slot: PaneId
  entry: EntryPath
}

/** Ein ausgestelltes Ticket; `dispose` beendet es. */
interface IssuedTicket extends Disposable {
  readonly ticket: PreviewTicket
  /** Die Adresse der nächsten Version; ab jetzt lädt nur sie. */
  nextUrl(): string
}

export interface PreviewTickets {
  /** Stellt ein neues Ticket aus: 32 zufällige Bytes als Hex. */
  issueTicket(target: TicketTarget): IssuedTicket
  /** Das Ziel des gültigen Tickets an dieser Adresse, gleich in welcher Version; sonst `undefined`. */
  targetOf(url: string): TicketTarget | undefined
  /** Ob die Adresse ein gültiges Ticket in seiner aktuellen Version trägt. Nur dorthin darf ein Rahmen. */
  isCurrent(url: string): boolean
  /** Für das Schema: das Ziel der aktuellen Version, solange sie unter der Grenze bleibt; sonst `undefined`. */
  load(url: string, now: number): TicketTarget | undefined
}

/** So oft lädt eine Version je Zeitfenster. Die App selbst lädt sie einmal, dazu der Umschalter. */
export const LOADS_PER_VERSION = { limit: 10, windowMs: 10_000 }

/** Zufällige Bytes; im Hauptprozess Web Crypto, in Tests fest. */
type RandomBytes = (size: number) => Uint8Array

const webCryptoBytes: RandomBytes = (size) => crypto.getRandomValues(new Uint8Array(size))

const hex = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

interface Entry {
  target: TicketTarget
  version: number
  loads: ReturnType<typeof rateLimit>
}

const newLoads = (): Entry['loads'] => rateLimit(LOADS_PER_VERSION.limit, LOADS_PER_VERSION.windowMs)

export function createPreviewTickets(randomBytes: RandomBytes = webCryptoBytes): PreviewTickets {
  const tickets = new Map<PreviewTicket, Entry>()
  const entryAt = (url: string): { entry: Entry; current: boolean } | undefined => {
    const address = frameAddressOf(url)
    const entry = address && tickets.get(address.ticket)
    return entry && { entry, current: address.version === entry.version }
  }
  return {
    issueTicket(target) {
      const ticket = hex(randomBytes(32)) as PreviewTicket
      const entry: Entry = { target, version: 0, loads: newLoads() }
      tickets.set(ticket, entry)
      return {
        ticket,
        nextUrl() {
          entry.version++
          entry.loads = newLoads()
          return frameUrl(ticket, entry.version)
        },
        dispose: () => void tickets.delete(ticket)
      }
    },
    targetOf: (url) => entryAt(url)?.entry.target,
    isCurrent: (url) => entryAt(url)?.current === true,
    load(url, now) {
      const found = entryAt(url)
      return found?.current && found.entry.loads.take(now).allowed ? found.entry.target : undefined
    }
  }
}
