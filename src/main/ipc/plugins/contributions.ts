/**
 * Die Beiträge der Erweiterungen zu Diensten des Kerns im Hauptprozess (erweiterungen/05): Beenden, Hintergrund,
 * Sessions, offene Ordner und Tray. Der Zusammenbau legt den Behälter einmal an und fragt nur ihn; welche
 * Erweiterung beiträgt, weiß er nicht. Gelesen wird bei jeder Frage neu, darum darf ein Beitrag nach Sessions,
 * Fenstern und Tray kommen (die Haupt-Teile starten mit den Routen). Ein Beitrag endet mit dem Bereich seiner
 * Erweiterung (`startMainPlugins`): Abschalten nimmt ihn heraus (Q11).
 *
 * Genau die Stellen, an denen heute die Inbox hängt (Spike 02, Abweichung 8); mehr nicht. Dazu Dienste, die der
 * Kern nutzt, ohne die Erweiterung zu importieren: die Zustellung einer Nachricht des Workflows (erweiterungen/18)
 * und die Gespräche der Prüfung, die Rückgabe, Abnahme und Notizen eines Tickets lesen (`reviewInbox`). Von den
 * Interaktionsseiten die Vorbereitung eines Laufs für ihren MCP-Server (`interactionLaunch`) und ihre Gäste
 * (`isGuest`).
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { disposeAll } from '../../lifecycle'
import type { AppTraySection } from '../../ports/app-tray'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { InteractionLaunch, InteractionRun, PreparedInteractions } from '../../ports/interaction-launch'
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
  /**
   * Arbeit, nach der nur das Abschalten fragt, nicht das Beenden (Interaktionsseiten: verbundene Claude-Sessions).
   * Beim Beenden fragt der Kern schon nach diesen Sessions; zählte sie `running`, stünden sie dort zweimal. Der Satz
   * kommt ebenso aus `closing`.
   */
  switchOffWork?(): number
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
  /**
   * Bereitet einen nativen Claude-Lauf für den MCP-Server `minimap-interactions` vor (Interaktionsseiten); ohne
   * Beitrag startet der Lauf ohne ihn.
   */
  interactionLaunch?: InteractionLaunch['prepare']
  /** Ist die Seite ein Gast der Erweiterung (Interaktionsseiten)? Gäste setzen ihre Policy selbst (S9). */
  isGuest?(page: Pick<WindowConnection, 'pageId'>): boolean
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
  const sentence = (one: MainContributions, count: number): string[] =>
    count > 0 && one.closing ? [one.closing(count)] : []
  /** Was beim Beenden endet. */
  const workOf = (one: MainContributions): string[] => sentence(one, one.running?.() ?? 0)
  /** Was beim Abschalten endet: dazu, wonach nur das Abschalten fragt. */
  const switchOffWorkOf = (one: MainContributions): string[] =>
    sentence(one, (one.running?.() ?? 0) + (one.switchOffWork?.() ?? 0))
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
      [...all].flatMap((entry) => (entry.id === id ? switchOffWorkOf(entry.contributions) : [])),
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
    reviewInbox: (): ReviewInbox | undefined => each().find((one) => one.reviewInbox)?.reviewInbox,
    /**
     * Die Vorbereitung eines Laufs der ersten Erweiterung, die eine bietet; ohne eine `undefined`, der Lauf startet
     * ohne MCP-Server wie vorher.
     */
    interactionLaunch: (run: InteractionRun): Promise<PreparedInteractions | undefined> =>
      each()
        .find((one) => one.interactionLaunch)
        ?.interactionLaunch?.(run) ?? Promise.resolve(undefined),
    /** Ist die Seite ein Gast einer Erweiterung? */
    isGuest: (page: Pick<WindowConnection, 'pageId'>): boolean => each().some((one) => one.isGuest?.(page) === true)
  }
}

export type PluginContributions = ReturnType<typeof createPluginContributions>
