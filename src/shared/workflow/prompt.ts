/**
 * Die erste Nachricht einer Session aus einem Ticket. Sie geht an `claude` und
 * kommt darum nicht aus dem Katalog der Oberfläche (src/shared/i18n/index.ts):
 * Die Vorlage ist Teil der Workflow-Einstellungen, die Nutzer ändern können.
 * Nur die Vorgabe richtet sich nach der Sprache beim ersten Öffnen.
 */
import type { Language } from '../i18n'
import type { Feature, Ticket, WorkflowConfig } from './model'

export const defaultPrompts: Record<Language, string> = {
  de: 'Bearbeite {{datei}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}{{auftrag}}\n\nBerichte über Ergebnis, Prüfungen und offene Entscheidungen. Ergänze Abweichungen unter „Comments“.',
  en: 'Work on {{file}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\n{{references}}{{task}}\n\nReport the result, the checks you ran and open decisions. Add deviations under "Comments".'
}

/** Was je Ticket-Typ zu tun ist. */
const tasks: Record<Language, Record<string, string>> = {
  de: {
    grilling: 'Kläre die offene Frage gemeinsam mit mir. Halte die Antwort im Ticket und die Entscheidung in der Karte fest.',
    research: 'Recherchiere die Frage anhand von Primärquellen. Halte Befunde und offene Punkte im Ticket fest.',
    prototype: 'Baue einen Clickdummy für die Frage im Ticket. Notiere, was sich damit prüfen lässt.',
    review: 'Prüfe Commit, Kriterien und Prüfberichte. Halte fest, was noch von Hand geprüft werden muss.',
    task: 'Setze das Ticket um. Prüfe die Abnahmekriterien und halte die Ergebnisse im Ticket fest.'
  },
  en: {
    grilling: 'Resolve the open question together with me. Record the answer in the ticket and the decision in the map.',
    research: 'Research the question using primary sources. Record findings and open points in the ticket.',
    prototype: 'Build a clickable prototype for the question in the ticket. Note what it lets us check.',
    review: 'Review the commit, criteria and test reports. Record what still needs a manual check.',
    task: 'Implement the ticket. Check the acceptance criteria and record the results in the ticket.'
  }
}

const labels: Record<Language, { references: string; featureDocs: string }> = {
  de: { references: 'Dateireferenzen:', featureDocs: 'die Dokumentation zum Feature' },
  en: { references: 'File references:', featureDocs: 'the feature documentation' }
}

/** Überschrift der Kriterien in neuen Tickets und Abschnitt „Tickets“ in neuen `spec.md`. */
export const fileHeadings: Record<Language, { criteria: string; tickets: string }> = {
  de: { criteria: 'Abnahmekriterien', tickets: 'Tickets' },
  en: { criteria: 'Acceptance criteria', tickets: 'Tickets' }
}

/**
 * Füllt die Vorlage. Platzhalter gibt es deutsch und englisch:
 * `{{datei}}`/`{{file}}`, `{{spezifikation}}`/`{{spec}}`,
 * `{{referenzen}}`/`{{references}}`, `{{auftrag}}`/`{{task}}`.
 */
export function sessionPrompt(
  ticket: Ticket,
  feature: Feature | undefined,
  config: WorkflowConfig,
  language: Language
): string {
  const text = labels[language]
  const spec = feature?.hasSpec ? `${feature.path}/spec.md` : text.featureDocs
  const references = ticket.references.length
    ? `${text.references}\n${ticket.references.map((path) => `- ${path}`).join('\n')}\n\n`
    : ''
  const task = tasks[language][ticket.type] ?? tasks[language].task!
  const values: Record<string, string> = {
    datei: ticket.path, file: ticket.path,
    spezifikation: spec, spec,
    referenzen: references, references,
    auftrag: task, task
  }
  return config.prompt.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match)
}

/** Der vorgeschlagene Name einer Session. */
export function sessionName(ticket: Ticket): string {
  return `#${ticket.number} ${ticket.title}`
}
