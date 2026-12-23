/**
 * Die Beiträge der Erweiterungen zu Diensten des Kerns im Hauptprozess (erweiterungen/05): Beenden, Hintergrund,
 * Sessions, offene Ordner und Tray. Der Zusammenbau legt den Behälter einmal an und fragt nur ihn; welche
 * Erweiterung beiträgt, weiß er nicht. Gelesen wird bei jeder Frage neu, darum darf ein Beitrag nach Sessions,
 * Fenstern und Tray kommen (die Haupt-Teile starten mit den Routen). Ein Beitrag endet mit dem Bereich seiner
 * Erweiterung (`switchMainPlugins`): Abschalten nimmt ihn heraus (Q11).
 *
 * Genau die Stellen, an denen heute die Inbox hängt (Spike 02, Abweichung 8); mehr nicht. Dienste mit einer Regel
 * statt einer Summe (ein Anbieter oder viele) sind Fähigkeiten des Kerns (`src/shared/capabilities/`,
 * `./capabilities.ts`, erweiterungen/26), etwa die Zustellung einer Nachricht des Workflows (`message-delivery`) und
 * die Gespräche der Prüfung (`review-threads`, erweiterungen/27). Von den Interaktionsseiten die Vorbereitung eines
 * Laufs für ihren MCP-Server (`interactionLaunch`), ihre Sessions aus `claude --bg` und ihre Gäste (`isGuest`).
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { disposeAll } from '../../lifecycle'
import type { AppTraySection } from '../../ports/app-tray'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { HandoverInbox } from '../../ports/handover-inbox'
import type { InteractionWait } from '../../ports/interaction-controller'
import type {
  InteractionLaunch,
  InteractionRun,
  InteractionSessions,
  InteractionSessionStart,
  PreparedInteractions
} from '../../ports/interaction-launch'
import type { Logger } from '../../ports/logger'
import type { WorkflowDecisions } from '../../ports/workflow-decisions'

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
  /** Empfänger und Zustellung einer Übergabe der Interaktionsseiten (Inbox, agent-driven-interactions/21). */
  handoverInbox?: HandoverInbox
  /** Der Stand benannter Entscheidungen für wartende Workflow-Zweige (Interaktionsseiten, agent-driven-interactions/22). */
  workflowDecisions?: WorkflowDecisions
  /** Erfährt jedes Warten einer Session auf ihre Seite (Inbox: Autopilot-Läufe, agent-driven-interactions/22, Q94). */
  decisionWaits?(wait: InteractionWait): void
  /**
   * Bereitet einen nativen Claude-Lauf für den MCP-Server `minimap-interactions` vor (Interaktionsseiten); ohne
   * Beitrag startet der Lauf ohne ihn.
   */
  interactionLaunch?: InteractionLaunch['prepare']
  /**
   * Der Server `minimap-interactions` für Sessions aus `claude --bg` (Interaktionsseiten, Q96): die Datei für
   * `--mcp-config` beim ersten Start und ein neues Token vor jedem Wecken; ohne Beitrag starten sie ohne ihn.
   */
  interactionSessions?: InteractionSessions
  /** Ist die Seite ein Gast der Erweiterung (Interaktionsseiten)? Gäste setzen ihre Policy selbst (S9). */
  isGuest?(page: Pick<WindowConnection, 'pageId'>): boolean
}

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

/** Was der Kern selbst tut, wenn keine Erweiterung den Dienst bietet. */
interface CoreFallbacks {
  /** Vor dem Wecken ohne Erweiterung „Interaktionen“: die Datei der Session ohne Server (R5). */
  interactionSessionsOff?: ((session: SessionId) => Promise<void>) | undefined
}

export function createPluginContributions(log: Pick<Logger, 'error'>, fallbacks: CoreFallbacks = {}) {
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
      // Nicht kopiert: Die Beiträge einer Erweiterung vor ihrem Start lesen erst beim Fragen (erweiterungen/19).
      const entry: Entry = { id, contributions, opened: new Map() }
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
    /** Die Übergabe über die Inbox der ersten Erweiterung, die sie bietet; ohne eine `undefined`. */
    handoverInbox: (): HandoverInbox | undefined => each().find((one) => one.handoverInbox)?.handoverInbox,
    /** Die Entscheidungen der ersten Erweiterung, die sie bietet; ohne eine `undefined`: Kein Zweig rückt vor. */
    workflowDecisions: (): WorkflowDecisions | undefined =>
      each().find((one) => one.workflowDecisions)?.workflowDecisions,
    /** Meldet ein Warten auf eine Seite an jede Erweiterung, die davon erfahren will. */
    decisionWaits: (wait: InteractionWait): void => each().forEach((one) => one.decisionWaits?.(wait)),
    /**
     * Die Vorbereitung eines Laufs der ersten Erweiterung, die eine bietet; ohne eine `undefined`, der Lauf startet
     * ohne MCP-Server wie vorher.
     */
    interactionLaunch: (run: InteractionRun): Promise<PreparedInteractions | undefined> =>
      each()
        .find((one) => one.interactionLaunch)
        ?.interactionLaunch?.(run) ?? Promise.resolve(undefined),
    /**
     * Der Server für Sessions aus `claude --bg` der ersten Erweiterung, die ihn bietet; ohne einen keiner (Q96). Ohne
     * Erweiterung leert der Kern vor dem Wecken die Datei der Session (`interactionSessionsOff`, R5).
     */
    interactionSessions: {
      start: (cwd: AbsolutePath): Promise<InteractionSessionStart | undefined> =>
        each()
          .find((one) => one.interactionSessions)
          ?.interactionSessions?.start(cwd) ?? Promise.resolve(undefined),
      wake: async (session: SessionId): Promise<void> => {
        const sessions = each().find((one) => one.interactionSessions)?.interactionSessions
        await (sessions ? sessions.wake(session) : fallbacks.interactionSessionsOff?.(session))
      }
    },
    /** Ist die Seite ein Gast einer Erweiterung? */
    isGuest: (page: Pick<WindowConnection, 'pageId'>): boolean => each().some((one) => one.isGuest?.(page) === true)
  }
}

export type PluginContributions = ReturnType<typeof createPluginContributions>

/** Was die Routen des Kerns vom Behälter nutzen (`RouteDependencies.contributions`). */
export type CoreContributions = Pick<
  PluginContributions,
  | 'add'
  | 'runningWorkOf'
  | 'ownSessions'
  | 'handoverInbox'
  | 'workflowDecisions'
  | 'decisionWaits'
  | 'interactionSessions'
>
