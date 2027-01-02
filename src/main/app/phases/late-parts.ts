/**
 * Die Teile des Zusammenbaus, die sich gegenseitig brauchen (prozesse-und-zusammenbau/03). `compose.ts` baut in Phasen,
 * und jede Phase bekommt die Ergebnisse der früheren. Braucht ein Teil einen aus einer späteren Phase, fragt es ihn
 * hier unter seinem Namen, erst im Rückruf. Ein zu früher Aufruf scheitert mit diesem Namen, statt still nichts zu tun.
 *
 * Ein neuer Platz ist nur für einen echten Kreis. Lässt sich der Teil in eine frühere Phase ziehen, gehört er dorthin.
 */
import type { AppCommands } from '../../ports/menu-host'
import type { EventSink } from '../../ports/event-sink'
import type { Git } from '../../ports/git'
import type { ServeShare } from '../../ports/served-share'
import type { OpenedSettings } from '../../settings'
import type { NativeSessions, Sessions } from '../../sessions'
import type { AgentBranches, AgentWakes, AskForPages, LinkOwnChat } from '../../device-sessions'
import type { AppWindows } from '../../windows'
import type { EnvironmentRuns } from '../../workflow'
import type { composeAgentApiWiring } from '../agent-api-wiring'
import type { AppParts } from '../app-parts'
import type { autopilotWiring } from '../autopilot-parts'
import type { hostOf } from '../extension-host-parts'
import type { nativeHistoryGuard } from '../native-lifecycle'
import type { composeStartupStatus } from '../provider-registry'
import type { appQuitFlow } from '../quit-parts'
import type { composeSandboxes } from '../sandbox-wiring'
import type { wireSessions } from '../session-wiring'
import type { studioRuntimes } from '../studio-parts'

export interface LateParts {
  /** Die Regel des Datenordners fragt die Liste der Zugangsdaten; die Einstellungen entstehen aus den Teilen, die sie tragen. */
  settings: Pick<OpenedSettings, 'get' | 'credentialFiles'>
  sessionCommands: import('../../agent-api').SessionCommands
  /** Endpunkt und Einstellungen melden an die Fenster; die Fenster brauchen Sprache, Einstellungen und Tray. */
  windows: AppWindows
  /** Der Endpunkt meldet ein neues Token; das Journal des Sinks endet beim Abbau vor dem Endpunkt. */
  events: Pick<EventSink, 'publish'>
  /** Eine PTY bekommt die Adresse der lokalen Tür; die Agenten-API braucht Endpunkt und Fenster. */
  agentApi: Pick<ReturnType<typeof composeAgentApiWiring>, 'doorVariables' | 'operationsIn' | 'gate'>
  /** Ein Token gilt in offenen und zuletzt geöffneten Ordnern, und ein Aufruf öffnet den seinen; das Öffnen braucht die Anbieter. */
  opener: Pick<
    ReturnType<typeof composeSandboxes>['opener'],
    | 'recentEnvironments'
    | 'openEnvironments'
    | 'chosenEnvironments'
    | 'openWithoutWindow'
    | 'windowOpened'
    | 'clientRevoked'
  >
  /** Die Anbieter melden ihre Turns; die Übersicht der Läufe braucht die Anbieter. */
  runtimes: Pick<ReturnType<typeof studioRuntimes>, 'turn'>
  /** Terminals, Board, Bilder und der Schutz beim Entfernen fragen die Worktrees; Git fragt, wer in ihnen arbeitet. */
  git: Git
  /** Git und die Ereignisse je Umgebung fragen die Sessions; sie brauchen die Worktrees. */
  sessions: Sessions
  /** Die Sessions kennen die Chats, die Chats melden an die Sessions; auch Konten und Fenster fragen sie. */
  nativeSessions: NativeSessions
  /** Die Agenten-API zweigt aus einem Chat ab; der Weg entsteht mit den Routen. Nur mit Fenstern. */
  chatBranches: AgentBranches
  /** Ebenso lässt sie einen Chat von Ereignissen wecken. Nur mit Fenstern. */
  chatWakes: AgentWakes
  /** Ebenso bittet sie darin um das Anlegen von Berichten. Nur mit Fenstern. */
  chatPages: AskForPages
  /** Ebenso verknüpft sie ihn mit dem, woran er arbeitet. Nur mit Fenstern. */
  chatLinks: LinkOwnChat
  /** `minimap serve --remote` gibt nach „bereit“ frei; der Weg entsteht mit den Routen (remote-control/147). */
  serveShare: ServeShare
  /** Eine Sandbox beendet Sessions vor dem Löschen; die Sessions brauchen „Zuletzt geöffnet“ vom Öffnen. */
  actions: Pick<ReturnType<typeof wireSessions>['actions'], 'stop'>
  /** Eine gelöschte Sandbox verlässt das Kostenbuch; das Kostenbuch braucht die Worktrees. */
  costs: Pick<ReturnType<AppParts['costs']>, 'book'>
  /** Der Tray zeigt den Autopilot; der Autopilot zeichnet den Tray neu. */
  autopilot: ReturnType<typeof autopilotWiring>['autopilot']
  /** Die Anbieter fragen den Stand von Claude; die Prüfung braucht die Anbieter. */
  claudeStatus: ReturnType<typeof composeStartupStatus>['claudeStatus']
  /** Ein Fenster sichert vor dem Schließen den Verlauf; der Wächter fragt die Fenster. Nur mit Fenstern. */
  historyGuard: ReturnType<typeof nativeHistoryGuard>
  /** Ein Ordner schließt, Ollama fragt Werkzeuge; der Erweiterungs-Host braucht den Router der Fenster. Nur mit Fenstern. */
  hosted: ReturnType<typeof hostOf>
  updates: Pick<import('../../updates').Updates, 'restarting'>
  /** Die Dienste je Umgebung gehören zu den Fenstern; die Läufe brauchen Ausführer und Ereignisse der Routen. Nur mit Fenstern. */
  workflowRuns: EnvironmentRuns['create']
  /** Fenster, Tray und Host fragen, ob die App endet; der Ablauf fragt sie alle. Nur mit Fenstern. */
  quitting: ReturnType<typeof appQuitFlow>
  /** Die Route führt Befehle des Menüs aus; das Menü entsteht nach den Routen. Nur mit Fenstern. */
  menu: AppCommands
}

export interface Late {
  /** Der Teil unter `name`; vor `bind` ein Fehler, der ihn nennt. */
  get<K extends keyof LateParts>(name: K): LateParts[K]
  /** Trägt ein, was eine Phase gebaut hat. */
  bind(parts: Partial<LateParts>): void
}

export function lateParts(): Late {
  const bound: Partial<LateParts> = {}
  return {
    get(name) {
      const part = bound[name]
      if (part === undefined) throw new Error(`compose: not ready: ${name}`)
      return part
    },
    bind: (parts) => void Object.assign(bound, parts)
  }
}
