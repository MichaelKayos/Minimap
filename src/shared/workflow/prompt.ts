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

/**
 * Die erste Nachricht der Session, die ein eben angelegtes Feature mit dem
 * Nutzer klärt und daraus Spezifikation und Tickets macht.
 */
export const defaultFeaturePrompts: Record<Language, string> = {
  de: 'Wir beginnen das Feature „{{name}}“ in {{ordner}}/. Dein Ticket ist {{ticket}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md, falls es sie gibt. Die Spezifikation steht in {{spezifikation}}.\n\n{{beschreibung}}Frag mich nach Ziel, Nutzern, Umfang, Grenzen und offenen Fragen, immer nur eine Frage auf einmal. Halte die Antworten in der Spezifikation fest und den Stand im Ticket. Wenn das Bild klar ist, schlag mir Tickets vor und lege sie nach meiner Zustimmung unter {{ordner}}/issues/ an.',
  en: 'We are starting the feature "{{name}}" in {{folder}}/. Your ticket is {{ticket}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first, if they exist. The spec is in {{spec}}.\n\n{{description}}Ask me about the goal, users, scope, limits and open questions, one question at a time. Record the answers in the spec and the progress in the ticket. Once the picture is clear, propose tickets and, after I agree, create them under {{folder}}/issues/.'
}

/** Was je Ticket-Typ zu tun ist. */
const tasks: Record<Language, Record<string, string>> = {
  de: {
    grilling: 'Kläre die offene Frage gemeinsam mit mir. Halte die Antwort im Ticket und die Entscheidung in der Karte fest.',
    research: 'Recherchiere die Frage anhand von Primärquellen. Halte Befunde und offene Punkte im Ticket fest.',
    prototype: 'Baue einen Clickdummy für die Frage im Ticket. Notiere, was sich damit prüfen lässt.',
    review: 'Prüfe Commit, Kriterien und Prüfberichte. Halte fest, was noch von Hand geprüft werden muss.',
    task: 'Setze das Ticket um. Prüfe die Abnahmekriterien und halte die Ergebnisse im Ticket fest.',
    bug: 'Behebe den Fehler im Ticket. Stelle ihn zuerst mit den Schritten nach und schreibe einen Test, der an ihm scheitert. Behebe dann die Ursache, prüfe die Abnahmekriterien und halte Ursache und Ergebnis im Ticket fest.'
  },
  en: {
    grilling: 'Resolve the open question together with me. Record the answer in the ticket and the decision in the map.',
    research: 'Research the question using primary sources. Record findings and open points in the ticket.',
    prototype: 'Build a clickable prototype for the question in the ticket. Note what it lets us check.',
    review: 'Review the commit, criteria and test reports. Record what still needs a manual check.',
    task: 'Implement the ticket. Check the acceptance criteria and record the results in the ticket.',
    bug: 'Fix the bug in the ticket. First reproduce it with the steps and write a test that fails because of it. Then fix the cause, check the acceptance criteria and record the cause and the result in the ticket.'
  }
}

/**
 * Was der Status vor dem Typ verlangt (docs/agents/triage-labels.md): Ein Ticket
 * in der Triage wird geklärt, nicht umgesetzt. Erst `ready-for-agent`,
 * `claimed` oder ein Ticket ohne Status bekommt den Auftrag seines Typs.
 */
export type SessionPhase = 'triage' | 'info' | 'human' | 'work'

export function sessionPhase(ticket: Pick<Ticket, 'status'>): SessionPhase {
  if (ticket.status === 'needs-triage') return 'triage'
  if (ticket.status === 'needs-info') return 'info'
  if (ticket.status === 'ready-for-human') return 'human'
  return 'work'
}

const phaseTasks: Record<Language, Record<Exclude<SessionPhase, 'work'>, string>> = {
  de: {
    triage: 'Triagiere das Ticket nach docs/agents/triage-labels.md, setze es noch nicht um. Prüfe es gegen Spezifikation und Karte und kläre offene Punkte mit mir, immer nur eine Frage auf einmal. Schärfe Beschreibung und Abnahmekriterien und setze danach den Status: ready-for-agent, ready-for-human, needs-info oder wontfix.',
    info: 'Dem Ticket fehlen Angaben, setze es noch nicht um. Frag mich danach, immer nur eine Frage auf einmal, halte die Antworten im Ticket fest und triagiere es danach neu nach docs/agents/triage-labels.md.',
    human: 'Das Ticket ist für die Umsetzung durch einen Menschen vorgesehen (ready-for-human). Setze es nicht selbstständig um: Unterstütze mich mit Erklärungen, Hinweisen und Prüfungen, wenn ich darum bitte.'
  },
  en: {
    triage: 'Triage the ticket following docs/agents/triage-labels.md; do not implement it yet. Check it against the spec and the map and resolve open points with me, one question at a time. Sharpen the description and acceptance criteria, then set the status: ready-for-agent, ready-for-human, needs-info or wontfix.',
    info: 'The ticket is missing information; do not implement it yet. Ask me for it, one question at a time, record the answers in the ticket and then triage it again following docs/agents/triage-labels.md.',
    human: 'The ticket is meant to be implemented by a human (ready-for-human). Do not implement it on your own: support me with explanations, pointers and checks when I ask.'
  }
}

const labels: Record<Language, { references: string; featureDocs: string; description: string }> = {
  de: { references: 'Dateireferenzen:', featureDocs: 'die Dokumentation zum Feature', description: 'Bisherige Beschreibung:' },
  en: { references: 'File references:', featureDocs: 'the feature documentation', description: 'Description so far:' }
}

/** Das erste Ticket eines neuen Features, wenn dazu eine Session startet. Text der Datei, nicht der Oberfläche. */
export const firstTickets: Record<Language, { title: string; description: string; criteria: string[] }> = {
  de: {
    title: 'Erstes Konzept',
    description: 'Ziel, Nutzer, Umfang, Grenzen und offene Fragen des Features gemeinsam klären und in der Spezifikation festhalten. Daraus die ersten Tickets ableiten.',
    criteria: ['Die Spezifikation beschreibt Ziel, Umfang und Grenzen.', 'Offene Fragen sind beantwortet oder als Ticket festgehalten.', 'Die ersten Tickets sind angelegt.']
  },
  en: {
    title: 'Initial concept',
    description: 'Clarify the goal, users, scope, limits and open questions of the feature together and record them in the spec. Derive the first tickets from it.',
    criteria: ['The spec describes the goal, scope and limits.', 'Open questions are answered or recorded as a ticket.', 'The first tickets are created.']
  }
}

/**
 * Die Vorgabe für die erste Nachricht von „Neue Session“ im Board: der Rahmen
 * des Features, ohne Ticket. Die Session wartet auf die nächste Nachricht,
 * etwa einen Screenshot aus dem Test, und hält sich an den Workflow.
 */
export const defaultBoardPrompts: Record<Language, string> = {
  de: 'Wir arbeiten am Feature „{{name}}“ in {{ordner}}/. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Die Spezifikation steht in {{spezifikation}}, die Tickets unter {{ordner}}/issues/.\n\n' +
    'Ich teste das Feature gerade und schicke dir gleich, was mir auffällt, oft als Screenshot. Warte auf meine nächste Nachricht. Kleine Korrekturen setzt du direkt um; wird daraus mehr, schlag mir zuerst ein Ticket unter {{ordner}}/issues/ vor.',
  en: 'We are working on the feature "{{name}}" in {{folder}}/. Read CLAUDE.md and docs/agents/issue-tracker.md first. The spec is in {{spec}}, the tickets are under {{folder}}/issues/.\n\n' +
    'I am testing the feature and will send you what I notice next, often as a screenshot. Wait for my next message. Make small fixes directly; if it turns into more, first propose a ticket under {{folder}}/issues/.'
}

/**
 * Füllt die Vorlage für „Neue Session“ im Board. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`.
 */
export function boardSessionPrompt(feature: Pick<Feature, 'title' | 'path' | 'hasSpec'>, config: WorkflowConfig, language: Language): string {
  const spec = feature.hasSpec ? `${feature.path}/spec.md` : labels[language].featureDocs
  const values: Record<string, string> = {
    name: feature.title,
    ordner: feature.path, folder: feature.path,
    spezifikation: spec, spec
  }
  return config.boardPrompt.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match)
}

/** Der Vermerk unter „Comments“, wenn „Feature einstellen“ ein offenes Ticket auf `wontfix` setzt. Text der Datei. */
export const sunsetNotes: Record<Language, (date: string, previous: string, reason: string) => string> = {
  de: (date, previous, reason) => `${date}: Auf wontfix gesetzt, weil das Feature eingestellt wurde${reason ? ` (${reason})` : ''}. Status vorher: ${previous || 'keiner'}.`,
  en: (date, previous, reason) => `${date}: Set to wontfix because the feature was sunset${reason ? ` (${reason})` : ''}. Previous status: ${previous || 'none'}.`
}

/** Überschrift der Kriterien in neuen Tickets und Abschnitt „Tickets“ in neuen `spec.md`. */
export const fileHeadings: Record<Language, { criteria: string; tickets: string; actual: string; expected: string; steps: string }> = {
  de: { criteria: 'Abnahmekriterien', tickets: 'Tickets', actual: 'Was passiert', expected: 'Was passieren sollte', steps: 'Schritte zum Nachstellen' },
  en: { criteria: 'Acceptance criteria', tickets: 'Tickets', actual: 'What happens', expected: 'What should happen', steps: 'Steps to reproduce' }
}

/** Die Kriterien eines neuen Bug-Tickets. Text der Datei, nicht der Oberfläche. */
export const bugCriteria: Record<Language, string[]> = {
  de: ['Ein Test stellt den Fehler nach und läuft nach der Behebung durch.', 'Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.'],
  en: ['A test reproduces the bug and passes after the fix.', 'Following the steps to reproduce no longer shows the bug.']
}

/**
 * Füllt die Vorlage. `{{auftrag}}` folgt erst dem Status, dann dem Typ
 * (`sessionPhase`). Platzhalter gibt es deutsch und englisch:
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
  const phase = sessionPhase(ticket)
  const task = phase === 'work' ? tasks[language][ticket.type] ?? tasks[language].task! : phaseTasks[language][phase]
  const values: Record<string, string> = {
    datei: ticket.path, file: ticket.path,
    spezifikation: spec, spec,
    referenzen: references, references,
    auftrag: task, task
  }
  return config.prompt.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match)
}

/**
 * Füllt die Vorlage für ein neues Feature. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`,
 * `{{beschreibung}}`/`{{description}}` (leer ohne Beschreibung), `{{ticket}}`
 * (das Ticket „Erstes Konzept“, sonst die Spezifikation).
 */
export function featureSessionPrompt(
  feature: { title: string; path: string; description: string; ticket?: string | undefined },
  config: WorkflowConfig,
  language: Language
): string {
  const spec = `${feature.path}/spec.md`
  const description = feature.description.trim() ? `${labels[language].description} ${feature.description.trim()}\n\n` : ''
  const values: Record<string, string> = {
    name: feature.title,
    ordner: feature.path, folder: feature.path,
    spezifikation: spec, spec,
    beschreibung: description, description,
    ticket: feature.ticket ?? spec
  }
  return config.featurePrompt.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match)
}

/** Der vorgeschlagene Name einer Session. */
export function sessionName(ticket: Ticket): string {
  return `#${ticket.number} ${ticket.title}`
}
