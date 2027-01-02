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
 * die Gespräche der Prüfung (`review-threads`, erweiterungen/27). Von den Interaktionsseiten ihre Gäste (`isGuest`).
 */
import { createContributedOperations } from '../../agent-api'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { disposeAll } from '../../lifecycle'
import type { AgentChats } from '../../ports/agent-chats'
import type { AppTraySection } from '../../ports/app-tray'
import type { AskAutopilotQuestion } from '../../ports/autopilot-questions'
import type { WindowConnection } from '../../ports/connection'
import type { ContributedDefinitions, ContributedSources } from '../../ports/contributed-workflows'
import type { Disposable } from '../../ports/disposable'
import type { EcsModel } from '../../ports/ecs-model'
import type { HandoverInbox } from '../../ports/handover-inbox'
import type { InteractionWait } from '../../ports/interaction-controller'
import type { Logger } from '../../ports/logger'
import type { PullRequestClaims } from '../../ports/pull-request-claims'
import type { PullRequestFacts } from '../../ports/pull-request-facts'
import type { WorkflowDecisions } from '../../ports/workflow-decisions'
import type { AutopilotTemplatesOf } from '../../../shared/workflows/autopilot-template'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { reportRun, type RunReport } from '../../../shared/workflows/run-report'

/** Was eine Erweiterung zu Diensten des Kerns beiträgt; jedes Feld ist frei. */
export interface MainContributions {
  /** Laufende Arbeit im Ordner, ohne Ordner die Gesamtzahl für Beenden und Abschalten (Inbox: laufende Züge). */
  running?(root?: AbsolutePath): number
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
  /** Ein Ordner ist offen, mit Fenster oder ohne (`minimap serve`), einmal; was zurückkommt, endet, wenn er schließt. */
  environmentOpened?(root: AbsolutePath): Disposable
  /**
   * Ein Fenster zeigt den Ordner; was zurückkommt, endet mit ihm. Für Arbeit, die von selbst ein Modell startet: Ohne
   * Fenster beginnt nur, was der Nutzer gerade selbst schickt oder startet (E312, remote-control/504). Wer das
   * unterscheidet, beginnt mit `environmentOpened` und hält alles andere an (Inbox, Minimap-Agenten).
   */
  windowOpened?(root: AbsolutePath): Disposable
  /** Ihr Abschnitt im Menü des Trays, oder keiner. */
  tray?(): AppTraySection | undefined
  /** Das Symbol des Trays kam nach dem Start (Linux, app-rahmen/81). */
  trayArrived?(): void
  /** Empfänger und Zustellung einer Übergabe der Interaktionsseiten (Inbox, agent-driven-interactions/21). */
  handoverInbox?: HandoverInbox
  /** Die Chats eines Minimap-Agenten mit dem Menschen (Inbox, agents-actors-and-personas/71). */
  agentChats?: AgentChats
  /** Das Produktmodell einer Umgebung für die Operationen `ecs.*` (Design-Studio, studio-ecs/33). */
  ecsModel?: EcsModel
  /** Der Stand benannter Entscheidungen für wartende Workflow-Zweige (Interaktionsseiten, agent-driven-interactions/22). */
  workflowDecisions?: WorkflowDecisions
  /** Der gelesene Stand der Pull Requests für die Bedingungen eines Workflowschritts (Pull Requests, workflows/73). */
  pullRequestFacts?: PullRequestFacts
  /** Die Ansprüche dieses Rechners auf Pull Requests (Pull Requests, workflows/85); ohne sie startet dort kein Autopilot. */
  pullRequestClaims?: PullRequestClaims
  /** Ihre Vorlagen für Autopiloten, damit ein Agent eine vorschlagen kann (Pull Requests, workflows/78). */
  autopilotTemplates?: { readonly of: AutopilotTemplatesOf }
  /**
   * Workflows, die sie aus eigenen Dateien ableitet (ADR 0068), nur lesbar. Jede Kennung beginnt mit `<id>:`; eine andere
   * nimmt der Kern nicht. `sources` nennt die Dateien hinter einer Fassung, für den Vergleich vor einer neuen Freigabe.
   */
  workflowDefinitions?: { readonly of: ContributedDefinitions; readonly sources?: ContributedSources }
  /**
   * Hört jeden beendeten Lauf eines Workflows, den sie beiträgt, synchron nach dem Schreiben des Journals (checks/07):
   * Dort bleiben beendete Läufe nur eine Zeit lang.
   */
  workflowRunEnded?(environment: AbsolutePath, report: RunReport): void
  /** Erfährt jedes Warten einer Session auf ihre Seite (Inbox: Autopilot-Läufe, agent-driven-interactions/22, Q94). */
  decisionWaits?(wait: InteractionWait): void
  /** Stellt dem Nutzer die Rückfrage eines Autopilot-Laufs (Inbox, agent-inbox/13). */
  askAutopilotQuestion?: AskAutopilotQuestion
  /** Ist die Seite ein Gast der Erweiterung (Interaktionsseiten)? Gäste setzen ihre Policy selbst (S9). */
  isGuest?(page: Pick<WindowConnection, 'pageId'>): boolean
}

/** Was eine Erweiterung im Behälter angemeldet hat, und je offenem Ordner, was ihr `environmentOpened` oder `windowOpened` hält. */
interface Entry {
  readonly id: string
  readonly contributions: MainContributions
  readonly opened: Map<OpenRoot, Disposable>
}

/** Ein offener Ordner; wer ihn zweimal öffnet, hat zwei. */
interface OpenRoot {
  readonly root: AbsolutePath
  /** Welcher Beitrag dazu gehört: der der Umgebung oder der ihres Fensters. */
  readonly by: 'environmentOpened' | 'windowOpened'
}

export function createPluginContributions(log: Pick<Logger, 'error'>) {
  // Je Anmeldung ein Eintrag: Abmelden nimmt genau ihn heraus.
  const all = new Set<Entry>()
  const roots = new Set<OpenRoot>()
  const none: ReadonlySet<SessionId> = new Set()
  const each = () => [...all].map(({ contributions }) => contributions)
  /** Was `entry` für den offenen Ordner hält; einmal je Ordner. */
  function open(entry: Entry, root: OpenRoot): void {
    const opened = entry.contributions[root.by]?.(root.root)
    if (opened) entry.opened.set(root, opened)
  }
  /** Je Erweiterung ihr Beitrag `by`, bis der Ordner schließt oder sie abgeschaltet wird. */
  function hold(root: AbsolutePath, by: OpenRoot['by']): Disposable {
    const opened: OpenRoot = { root, by }
    roots.add(opened)
    for (const entry of all) open(entry, opened)
    return {
      dispose: () => {
        if (!roots.delete(opened)) return
        // Die Jüngste zuerst, wie jeder Abbau.
        for (const entry of [...all].reverse()) close(entry, opened)
      }
    }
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
    /** Die Operationen der Agenten-API aus den laufenden Erweiterungen (agenten-zugriff/24). */
    operations: createContributedOperations(),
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
    running: (root?: AbsolutePath): number => each().reduce((sum, one) => sum + (one.running?.(root) ?? 0), 0),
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
    /** Ein Ordner öffnet, mit Fenster oder ohne. */
    environmentOpened: (root: AbsolutePath): Disposable => hold(root, 'environmentOpened'),
    /** Ein Fenster zeigt den Ordner. */
    windowOpened: (root: AbsolutePath): Disposable => hold(root, 'windowOpened'),
    tray: (): readonly AppTraySection[] => each().flatMap((one) => one.tray?.() ?? []),
    trayArrived: (): void => each().forEach((one) => one.trayArrived?.()),
    /** Die Übergabe über die Inbox der ersten Erweiterung, die sie bietet; ohne eine `undefined`. */
    handoverInbox: (): HandoverInbox | undefined => each().find((one) => one.handoverInbox)?.handoverInbox,
    /** Die Chats der Minimap-Agenten der ersten Erweiterung, die sie bietet; ohne eine `undefined`: kein Chat. */
    agentChats: (): AgentChats | undefined => each().find((one) => one.agentChats)?.agentChats,
    /** Das Produktmodell der ersten Erweiterung, die es bietet; ohne eine `undefined`: `ecs.*` antwortet `unavailable`. */
    ecsModel: (): EcsModel | undefined => each().find((one) => one.ecsModel)?.ecsModel,
    /** Die Entscheidungen der ersten Erweiterung, die sie bietet; ohne eine `undefined`: Kein Zweig rückt vor. */
    workflowDecisions: (): WorkflowDecisions | undefined =>
      each().find((one) => one.workflowDecisions)?.workflowDecisions,
    /** Der Stand der Pull Requests der ersten Erweiterung, die ihn liest; ohne eine gilt keine Bedingung als erfüllt. */
    pullRequestFacts: (): PullRequestFacts | undefined => each().find((one) => one.pullRequestFacts)?.pullRequestFacts,
    /** Die Ansprüche der ersten Erweiterung, die sie hält; ohne eine startet an einem Pull Request nichts. */
    pullRequestClaims: (): PullRequestClaims | undefined =>
      each().find((one) => one.pullRequestClaims)?.pullRequestClaims,
    /** Die Vorlagen aller laufenden Erweiterungen, die welche mitbringen. */
    autopilotTemplates: (): readonly AutopilotTemplatesOf[] =>
      each().flatMap((one) => one.autopilotTemplates?.of ?? []),
    /** Die Workflows aller laufenden Erweiterungen, die welche ableiten; je Erweiterung nur unter ihrer Vorsilbe. */
    workflowDefinitions: (): readonly ContributedDefinitions[] =>
      [...all].flatMap(({ id, contributions: { workflowDefinitions } }) =>
        workflowDefinitions
          ? [async (...of) => (await workflowDefinitions.of(...of)).filter((one) => one.id.startsWith(`${id}:`))]
          : []
      ),
    /** Die Dateien hinter einer Fassung, von der Erweiterung, unter deren Vorsilbe sie steht (checks/11). */
    workflowSources: (async (files, environment, version) =>
      [...all]
        .find(({ id }) => version.id.startsWith(`${id}:`))
        ?.contributions.workflowDefinitions?.sources?.(files, environment, version)) satisfies ContributedSources,
    /** Gibt einen beendeten Lauf der Erweiterung, unter deren Vorsilbe sein Workflow steht. */
    workflowRunEnded(environment: AbsolutePath, run: WorkflowRun): void {
      const owner = [...all].find(({ id }) => run.definition.id.startsWith(`${id}:`))?.contributions
      if (!owner?.workflowRunEnded) return
      const report = reportRun({ run, usage: [] }, Date.now())
      if (report) owner.workflowRunEnded(environment, report)
    },
    /** Meldet ein Warten auf eine Seite an jede Erweiterung, die davon erfahren will. */
    decisionWaits: (wait: InteractionWait): void => each().forEach((one) => one.decisionWaits?.(wait)),
    /** Stellt gerade eine Erweiterung Rückfragen (die Inbox ist an)? */
    asksAutopilotQuestions: (): boolean => each().some((one) => one.askAutopilotQuestion),
    /** Die erste Erweiterung, die Rückfragen stellt; ohne eine `unavailable`: Der Lauf endet mit *Frage offen*. */
    askAutopilotQuestion: (async (root, ask) =>
      each()
        .find((one) => one.askAutopilotQuestion)
        ?.askAutopilotQuestion?.(root, ask) ?? 'unavailable') satisfies AskAutopilotQuestion,
    /** Ist die Seite ein Gast einer Erweiterung? */
    isGuest: (page: Pick<WindowConnection, 'pageId'>): boolean => each().some((one) => one.isGuest?.(page) === true)
  }
}

export type PluginContributions = ReturnType<typeof createPluginContributions>

/** Was die Routen des Kerns vom Behälter nutzen (`RouteDependencies.contributions`). */
export type CoreContributions = Pick<
  PluginContributions,
  | 'add'
  | 'operations'
  | 'runningWorkOf'
  | 'ownSessions'
  | 'handoverInbox'
  | 'workflowDecisions'
  | 'pullRequestFacts'
  | 'pullRequestClaims'
  | 'autopilotTemplates'
  | 'workflowDefinitions'
  | 'workflowSources'
  | 'decisionWaits'
  | 'workflowRunEnded'
>
