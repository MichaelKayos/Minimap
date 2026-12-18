/**
 * Die Beiträge der Erweiterungen zu Diensten des Kerns im Hauptprozess (erweiterungen/05): Beenden, Hintergrund,
 * Sessions, offene Ordner und Tray. Der Zusammenbau legt den Behälter einmal an und fragt nur ihn; welche
 * Erweiterung beiträgt, weiß er nicht. Gelesen wird bei jeder Frage neu, darum darf ein Beitrag nach Sessions,
 * Fenstern und Tray kommen (die Haupt-Teile starten mit den Routen). Ein Beitrag endet mit dem Bereich seiner
 * Erweiterung (`startMainPlugins`): Abschalten nimmt ihn heraus (Q11).
 *
 * Genau die Stellen, an denen heute die Inbox hängt (Spike 02, Abweichung 8); mehr nicht. Dazu Dienste, die der
 * Kern nutzt, ohne die Erweiterung zu importieren: die Zustellung einer Nachricht des Workflows (erweiterungen/18)
 * und die Gespräche der Prüfung, die Rückgabe, Abnahme und Notizen eines Tickets lesen (`reviewInbox`).
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { disposeAll } from '../../lifecycle'
import type { AppTraySection } from '../../ports/app-tray'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import type { ReviewParts, ReturnSources } from '../../workflow'

/** Eine Nachricht des Workflows an einen Menschen (Dienst `message`, etwa an `human:local`). */
interface AgentMessage {
  text: string
  target: string
}

/** Zugestellt mit der ID des Gesprächs, oder ungewiss: Vielleicht ist sie geschrieben, vielleicht nicht. */
type AgentDelivery = { ok: true; threadId: string } | { ok: false; failure: 'uncertain' }

/** Was eine Erweiterung zu Diensten des Kerns beiträgt; jedes Feld ist frei. */
export interface MainContributions {
  /** Arbeit, nach der das Beenden fragt und ohne die es still beendet (Inbox: laufende Züge). */
  running?(): number
  /**
   * Der Satz der Rückfrage beim Beenden, was von `count` laufender Arbeit mit der App endet, aus dem eigenen Katalog
   * (Inbox: „2 Inbox-Turns werden beendet.“). Der Kern zeigt ihn, ohne die Erweiterung zu kennen (erweiterungen/08).
   */
  closing?(count: number): string
  /** Hält die App, wenn alle Fenster zu sind (Inbox: Zustellung im Hintergrund). */
  keepsAlive?(): boolean
  /** Sessions der Erweiterung: Die Liste der Sessions zeigt sie nicht (Inbox: ihre Züge). */
  ownSessions?(): Promise<ReadonlySet<SessionId>>
  /** Ein Ordner öffnet in einem Fenster; was zurückkommt, endet, wenn er schließt. */
  environmentOpened?(root: AbsolutePath): Disposable
  /** Ihr Abschnitt im Menü des Trays, oder keiner. */
  tray?(): AppTraySection | undefined
  /** Das Symbol des Trays kam nach dem Start (Linux, app-rahmen/81). */
  trayArrived?(): void
  /** Stellt eine Nachricht des Workflows zu (Inbox: ein neues Gespräch, erweiterungen/18). */
  agentDelivery?(environment: AbsolutePath, message: AgentMessage): Promise<AgentDelivery>
  /** Die Gespräche der Prüfung für den Workflow (Inbox: Lesemodell und Wurzel des Ordners). */
  reviewInbox?: ReviewInbox
}

/**
 * Die Gespräche der Prüfung (Inbox): ihr Stand je Ordner und die Wurzel, unter der Rückgabe, Abnahme und Notizen eines
 * Tickets stehen. Der Workflow fragt sie über den Behälter, ohne die Erweiterung zu kennen.
 */
type ReviewInbox = ReturnSources['inbox'] & NonNullable<ReviewParts['inboxCoordinator']>

/** Was eine Erweiterung im Behälter angemeldet hat, und je offenem Ordner, was ihr `environmentOpened` hält. */
interface Entry {
  readonly id: string
  readonly contributions: MainContributions
  readonly opened: Map<OpenRoot, Disposable>
}

/** Ein offener Ordner eines Fensters; zwei Fenster mit demselben Ordner sind zwei. */
interface OpenRoot {
  readonly root: AbsolutePath
}

export function createPluginContributions(log: Pick<Logger, 'error'>) {
  // Je Anmeldung ein Eintrag: Abmelden nimmt genau ihn heraus.
  const all = new Set<Entry>()
  const roots = new Set<OpenRoot>()
  const none: ReadonlySet<SessionId> = new Set()
  const each = () => [...all].map(({ contributions }) => contributions)
  /** Was `entry` für den offenen Ordner hält; einmal je Ordner. */
  function open(entry: Entry, root: OpenRoot): void {
    const opened = entry.contributions.environmentOpened?.(root.root)
    if (opened) entry.opened.set(root, opened)
  }
  function close(entry: Entry, root: OpenRoot): void {
    const opened = entry.opened.get(root)
    entry.opened.delete(root)
    if (opened) disposeAll([opened], log).dispose()
  }
  const workOf = (one: MainContributions): string[] => {
    const count = one.running?.() ?? 0
    return count > 0 && one.closing ? [one.closing(count)] : []
  }
  return {
    /**
     * Meldet die Beiträge einer Erweiterung an (`id` nennt sie); schon offene Ordner holt sie nach (Q11). Das
     * `Disposable` nimmt sie heraus und gibt frei, was sie je offenem Ordner hielt; die Ordner bleiben offen.
     */
    add(id: string, contributions: MainContributions): Disposable {
      const entry: Entry = { id, contributions: { ...contributions }, opened: new Map() }
      all.add(entry)
      for (const root of roots) open(entry, root)
      return {
        dispose: () => {
          if (!all.delete(entry)) return
          for (const root of [...entry.opened.keys()]) close(entry, root)
        }
      }
    },
    running: (): number => each().reduce((sum, one) => sum + (one.running?.() ?? 0), 0),
    /** Je Erweiterung mit laufender Arbeit ihr Satz für die Rückfrage beim Beenden. */
    runningWork: (): readonly string[] => each().flatMap(workOf),
    /** Die laufende Arbeit einer Erweiterung, für die Rückfrage vor dem Abschalten (erweiterungen/08). */
    runningWorkOf: (id: string): readonly string[] =>
      [...all].flatMap((entry) => (entry.id === id ? workOf(entry.contributions) : [])),
    keepsAlive: (): boolean => each().some((one) => one.keepsAlive?.() === true),
    async ownSessions(): Promise<ReadonlySet<SessionId>> {
      const sets = await Promise.all(each().map((one) => one.ownSessions?.() ?? none))
      const nonEmpty = sets.filter((set) => set.size > 0)
      // Eine Erweiterung: ihre Menge, wie bisher; mehrere zusammen.
      return nonEmpty.length <= 1 ? (nonEmpty[0] ?? none) : new Set(nonEmpty.flatMap((set) => [...set]))
    },
    /** Ein Ordner öffnet in einem Fenster: je Erweiterung ihr Beitrag, bis er schließt oder sie abgeschaltet wird. */
    environmentOpened(root: AbsolutePath): Disposable {
      const opened: OpenRoot = { root }
      roots.add(opened)
      for (const entry of all) open(entry, opened)
      return {
        dispose: () => {
          if (!roots.delete(opened)) return
          // Die Jüngste zuerst, wie jeder Abbau.
          for (const entry of [...all].reverse()) close(entry, opened)
        }
      }
    },
    tray: (): readonly AppTraySection[] => each().flatMap((one) => one.tray?.() ?? []),
    trayArrived: (): void => each().forEach((one) => one.trayArrived?.()),
    /**
     * Die Zustellung der ersten Erweiterung, die eine bietet; ohne eine `undefined`: Der Workflow lehnt die
     * Nachricht dann ab, wie ohne Inbox.
     */
    agentDelivery(environment: AbsolutePath, message: AgentMessage): Promise<AgentDelivery> | undefined {
      return each()
        .find((one) => one.agentDelivery)
        ?.agentDelivery?.(environment, message)
    },
    /** Die Gespräche der Prüfung der ersten Erweiterung, die sie bietet; ohne eine `undefined`, wie ohne Inbox. */
    reviewInbox: (): ReviewInbox | undefined => each().find((one) => one.reviewInbox)?.reviewInbox
  }
}

export type PluginContributions = ReturnType<typeof createPluginContributions>
