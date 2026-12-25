import type { JobAction } from '../../agent-inbox/jobs'
import type { AgentFault } from '../../contract/minimap-agents'
import { shownView } from '../shown-view'
import { callRefusals } from './call-refusals'
import { sessionDialogs } from './sessionDialogs'
import { sidebar } from './sidebar'

/** Ohne Anmeldung antwortet nur die Vorlage; sie nennt den Anbieter und den Weg, nie das Big-Brain (E253). */
const offer = 'Für Antworten Claude Code anmelden: Einstellungen › Anbieter › Konten.'

/**
 * Überschrift und Seitennamen der Antwort an den Nutzer. Die Seiten der Erweiterungen stehen hier als Text, denn der
 * Kern übersetzt ohne sie; `shown-view.test.ts` vergleicht alle mit ihrem Titel in der Oberfläche.
 */
const shownWords = {
  page: sidebar.pageContext,
  heading: 'Du siehst gerade:',
  titles: {
    archive: sessionDialogs.lists.archive,
    ended: sessionDialogs.lists.ended,
    settings: sidebar.ribbon.settings,
    imports: sidebar.ribbon.imports,
    projectMap: sidebar.ribbon.areas.projectMap,
    workContext: sidebar.ribbon.areas.workContexts,
    costs: 'Kosten',
    starting: sidebar.newSession,
    gitRemoteBranches: 'Remote-Branches',
    decisions: 'Entscheidungen',
    gitControlCenter: 'Git-Kontrollzentrum',
    githubControlCenter: 'GitHub-Kontrollzentrum',
    harnessDetails: 'Harness-Details',
    inbox: 'Inbox',
    monitor: 'Systemmonitor',
    pullRequests: 'Pull Requests',
    studio: 'Studio',
    whiteboards: 'Whiteboards',
    azureDevOps: 'Azure DevOps'
  }
}

/**
 * Texte, die die Domäne der Inbox im Hauptprozess in Nachrichten an Agenten schreibt (Kern, ADR 0020: stdio-Weg ohne
 * App). Sie gehören dem Kern und nicht dem Katalog der Inbox, damit `src/main/agent-inbox/**` ohne die Erweiterung
 * übersetzt (erweiterungen/41).
 */
export const agentMessages = {
  permissionQuestion: 'Freigabe nötig. Erlaube den benötigten Zugriff in Claude Code und versuche es erneut.',
  handoffHeadings: {
    goal: 'Ziel',
    source: 'Quelle',
    decisions: 'Entscheidungen',
    context: 'Kontext und getroffene Entscheidungen',
    artifacts: 'Geänderte Artefakte',
    questions: 'Offene Fragen',
    nextStep: 'Nächster Schritt'
  },
  jobOutcome: {
    resolve: 'Ende bestätigt',
    complete: 'Erledigt',
    decline: 'Abgelehnt',
    block: 'Blockiert',
    ask: 'Rückfrage',
    reassign: 'Weitergegeben'
  } satisfies Record<JobAction['kind'], string>,
  /** Was der mitgelieferte Agent ohne Modell schreibt, und warum ein Gedanke scheiterte (agents-actors-and-personas/71). */
  shipped: {
    replies: {
      viewAndOffer: (view: string) => `${shownView(view, shownWords)}\n\n${offer}`,
      offer,
      thoughtFailed: (reason: string) => `Kein Ergebnis: ${reason}.`
    },
    /** Beim Beenden der App, neben laufenden Sessions. */
    closing: (count: number) =>
      count === 1 ? '1 Gedanke eines Agenten wird beendet.' : `${count} Gedanken von Agenten werden beendet.`,
    faults: {
      ...callRefusals,
      'signed-out': 'Abgemeldet',
      offline: 'Offline',
      'rate-limited': 'Limit erreicht',
      'session-not-found': 'Session nicht gefunden',
      'session-busy': 'Session belegt',
      'permission-required': 'Freigabe nötig',
      'invalid-result': 'Ungültiges Ergebnis',
      'invalid-input': 'Interner Fehler',
      'model-missing': 'Modell fehlt',
      'model-without-tools': 'Modell ohne Werkzeuge',
      timeout: 'Zeitgrenze erreicht',
      canceled: 'Abgebrochen',
      failed: 'Turn gescheitert',
      unclear: 'Ausgang unklar',
      interrupted: 'Durch Neustart unterbrochen',
      'chat-archived': 'Chat archiviert',
      'chat-missing': 'Chat fehlt',
      'answer-unconfirmed': 'Nicht bestätigt'
    } satisfies Record<AgentFault, string>
  }
}
