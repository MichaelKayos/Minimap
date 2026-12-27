/**
 * Der Auftrag einer Session aus einem Ticket (`{{auftrag}}`): nach Phase aus
 * Status und Spalte, dann nach Typ. Text der Datei, nicht der Oberfläche; die
 * Vorlagen, die ihn einsetzen, stehen in `prompt.ts` und `builtin-templates.ts`.
 */
import type { Language } from '../i18n'
import { reviewColumn, type SessionPhase } from './board'
import type { Ticket, WorkflowConfig } from './model'

export const planningTasks: Record<Language, string> = {
  de: '\n\nSchlage beim Grilling und beim Anlegen von Tickets für jedes Kriterium eine Prüfung mit erwartetem Ergebnis vor. Stimme die Prüftiefe mit mir nach Risiko ab. Nutze standard für die vereinbarte Prüfung, review zusätzlich für eine unabhängige Review und critical zusätzlich für eine menschliche Bestätigung. Schreibe direkt unter das Kriterium eine eigene Zeile `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. Referenz ist manual, studio oder workflow:ID@Version. Keine Befehle, keine Freigabe und kein Beleg.',
  en: '\n\nWhen grilling or drafting tickets, propose a check and expected outcome for each criterion. Agree on depth with me based on risk. Use standard for the planned check, review to add independent review and critical to require human confirmation as well. Add one line directly below the criterion in the form `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. The reference is manual, studio or workflow:ID@Version. Never include a command. A plan grants no permission and counts as no evidence.'
}

const verdictLines = '`- <Datum>, Review: abnehmen — <Begründung>` / `- <Datum>, Review: zurückgeben — <Begründung>`'

export const reviewTasks: Record<Language, string> = {
  de: `Prüfe nach, was umgesetzt wurde, setze nichts Neues um. Prüfe den Commit und jedes abgehakte Kriterium mit seinem Beleg selbst. Lass Ticket und Code unverändert. Nur der Nutzer schließt das Ticket. Gib für ## Comments genau eine Zeile mit heutigem Datum (JJJJ-MM-TT) und Begründung zurück. Wähle die passende Form aus ${verdictLines}.`,
  en: `Review what was implemented. Check the commit and verify every ticked criterion and its evidence yourself. Leave the ticket and code unchanged. Only the user closes the ticket. Return one line for ## Comments with today's date (YYYY-MM-DD) and your reason. Keep the verdict words as shown in ${verdictLines}.`
}

/** Was je Ticket-Typ zu tun ist. */
const tasks: Record<Language, Record<string, string>> = {
  de: {
    grilling:
      'Kläre die offene Frage gemeinsam mit mir. Halte die Antwort im Ticket und die Entscheidung in der Karte fest.' +
      planningTasks.de,
    research: 'Recherchiere die Frage anhand von Primärquellen. Halte Befunde und offene Punkte im Ticket fest.',
    prototype: 'Baue einen Clickdummy für die Frage im Ticket. Notiere, was sich damit prüfen lässt.',
    review: 'Prüfe Commit, Kriterien und Prüfberichte. Halte fest, was noch von Hand geprüft werden muss.',
    task: 'Setze das Ticket um. Prüfe die Abnahmekriterien und halte die Ergebnisse im Ticket fest.',
    bug: 'Behebe den Fehler im Ticket. Stelle ihn zuerst mit den Schritten nach und schreibe einen Test, der an ihm scheitert. Behebe dann die Ursache, prüfe die Abnahmekriterien und halte Ursache und Ergebnis im Ticket fest.'
  },
  en: {
    grilling:
      'Resolve the open question together with me. Record the answer in the ticket and the decision in the map.' +
      planningTasks.en,
    research: 'Research the question using primary sources. Record findings and open points in the ticket.',
    prototype: 'Build a clickable prototype for the question in the ticket. Note what it lets us check.',
    review: 'Review the commit, criteria and test reports. Record what still needs a manual check.',
    task: 'Implement the ticket. Check the acceptance criteria and record the results in the ticket.',
    bug: 'Fix the bug in the ticket. First reproduce it with the steps and write a test that fails because of it. Then fix the cause, check the acceptance criteria and record the cause and the result in the ticket.'
  }
}

/**
 * Was die Phase vor dem Typ verlangt (`sessionPhase`, docs/agents/triage-labels.md):
 * Ein Ticket in der Triage wird geklärt, nicht umgesetzt; eines in
 * „Nachprüfen“ wird geprüft. Erst beim Bauen zählt der Auftrag des Typs.
 */
const phaseTasks: Record<Language, Record<Exclude<SessionPhase, 'build'>, string>> = {
  de: {
    review: reviewTasks.de,
    triage:
      'Triagiere das Ticket nach docs/agents/triage-labels.md, setze es noch nicht um. Prüfe es gegen Spezifikation und Karte und kläre offene Punkte mit mir, immer nur eine Frage auf einmal. Schärfe Beschreibung und Abnahmekriterien und setze danach den Status: ready-for-agent, ready-for-human, needs-info oder wontfix.' +
      planningTasks.de,
    clarify:
      'Dem Ticket fehlen Angaben, setze es noch nicht um. Frag mich danach, immer nur eine Frage auf einmal, halte die Antworten im Ticket fest und triagiere es danach neu nach docs/agents/triage-labels.md.',
    human:
      'Das Ticket ist für die Umsetzung durch einen Menschen vorgesehen (ready-for-human). Setze es nicht selbstständig um: Unterstütze mich mit Erklärungen, Hinweisen und Prüfungen, wenn ich darum bitte.'
  },
  en: {
    review: reviewTasks.en,
    triage:
      'Triage the ticket following docs/agents/triage-labels.md; do not implement it yet. Check it against the spec and the map and resolve open points with me, one question at a time. Sharpen the description and acceptance criteria, then set the status: ready-for-agent, ready-for-human, needs-info or wontfix.' +
      planningTasks.en,
    clarify:
      'The ticket is missing information; do not implement it yet. Ask me for it, one question at a time, record the answers in the ticket and then triage it again following docs/agents/triage-labels.md.',
    human:
      'The ticket is meant to be implemented by a human (ready-for-human). Do not implement it on your own: support me with explanations, pointers and checks when I ask.'
  }
}

/**
 * Wie eine Bau-Session endet (workflow-board/40): Sie hakt ab, was erfüllt ist,
 * und stellt das Ticket in die Spalte „Nachprüfen“, statt es zu schließen.
 * Geschlossen wird nach der Nachprüfung. Gilt für Tickets, die etwas
 * umsetzen (`task`, `bug`), und nur, wenn die Konfiguration eine solche
 * Spalte hat; sonst bleibt der Auftrag des Typs, wie er ist.
 */
const buildEnds: Record<Language, (title: string, id: string) => string> = {
  de: (title, id) =>
    `Hake danach jedes erfüllte und geprüfte Kriterium ab und stelle das Ticket in die Spalte „${title}“: Setze im Frontmatter stage: ${id}. Setze den Status nicht auf resolved; geschlossen wird erst nach der Nachprüfung.`,
  en: (title, id) =>
    `Then tick every criterion that is met and checked, and move the ticket to the column "${title}": set stage: ${id} in the frontmatter. Do not set the status to resolved; the ticket is closed only after the review.`
}

/** Die Typen, deren Bau-Session in „Nachprüfen“ endet. */
const implementing = new Set(['task', 'bug'])

/** Der Auftrag nach Phase und Typ, mit dem Weg nach „Nachprüfen“ bei einer Bau-Session. */
export function taskFor(
  ticket: Pick<Ticket, 'type'>,
  phase: SessionPhase,
  config: WorkflowConfig,
  language: Language
): string {
  if (phase === 'build') {
    // Ein unbekannter Typ bekommt den Auftrag eines Bau-Tickets.
    const type = tasks[language][ticket.type] ? ticket.type : 'task'
    const task = tasks[language][type]!
    const review = reviewColumn(config)
    return implementing.has(type) && review ? `${task} ${buildEnds[language](review.title, review.id)}` : task
  }
  return phaseTasks[language][phase]
}
