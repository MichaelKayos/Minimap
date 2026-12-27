import type { JobAction } from '../../agent-inbox/jobs'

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
  } satisfies Record<JobAction['kind'], string>
}
