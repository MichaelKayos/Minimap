import type { JobAction } from '../../agent-inbox/jobs'
import type { AgentFault, BrainStop } from '../../contract/minimap-agents'
import { shownView } from '../shown-view'
import { callRefusals } from './call-refusals'
import { sessionDialogs } from './sessionDialogs'
import { sidebar } from './sidebar'

/** Warum Claude Code hier nicht antwortet, wenn eine Anmeldung nichts ändert (AGENT-30). */
const brainStops = {
  'provider-off': 'Anbieter deaktiviert',
  'account-missing': callRefusals['account-missing'],
  'account-off': callRefusals['account-off'],
  'project-unknown': callRefusals['project-unknown'],
  'not-permitted': 'Eine Regel des Ordners erlaubt es nicht',
  'git-unusable': 'Git fehlt oder ist zu alt',
  unavailable: 'Anbieter antwortet nicht'
} satisfies Record<Exclude<BrainStop, 'signed-out'>, string>

/** Wo der Nutzer den Grund aufhebt; ohne Eintrag hilft keine Einstellung. */
const brainWays: Partial<Record<BrainStop, string>> = {
  'provider-off': 'Einstellungen › Anbieter › Vorgaben',
  'not-permitted': 'Einstellungen › Anbieter › Vorgaben › Regeln',
  'account-missing': 'Einstellungen › Anbieter › Konten',
  'account-off': 'Einstellungen › Anbieter › Konten'
}

/** Ohne Claude Code antwortet nur die Vorlage; sie nennt Grund und Weg, nie das Big-Brain (E253). */
function unavailable(stop?: BrainStop): string {
  if (!stop) return 'Claude Code war gerade nicht verfügbar.'
  if (stop === 'signed-out') return 'Für Antworten Claude Code anmelden: Einstellungen › Anbieter › Konten.'
  const way = brainWays[stop]
  return `Claude Code ist in diesem Projekt nicht verfügbar: ${brainStops[stop]}.${way ? ` Ändern: ${way}.` : ''}`
}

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
    checkDurations: 'Laufzeiten der Checks',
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
      /** `stop`: warum ohne Modell; ohne steht nur die Ansicht da. */
      viewAndOffer: (view: string, stop?: BrainStop) =>
        [shownView(view, shownWords), ...(stop ? [unavailable(stop)] : [])].join('\n\n'),
      unavailable,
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
      storage: 'Session nicht gespeichert',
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
      'folder-missing': 'Ordner der Nachricht fehlt',
      'chat-archived': 'Chat archiviert',
      'chat-missing': 'Chat fehlt',
      'answer-unconfirmed': 'Nicht bestätigt'
    } satisfies Record<AgentFault, string>
  }
}
