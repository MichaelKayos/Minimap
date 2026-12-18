/**
 * Die erste Nachricht einer Session aus einem Ticket. Sie geht an `claude` und
 * kommt darum nicht aus dem Katalog der Oberfläche (src/shared/i18n/index.ts):
 * Die Vorlage ist Teil der Workflow-Einstellungen, die Nutzer ändern können.
 * Nur die Vorgabe richtet sich nach der Sprache beim ersten Öffnen.
 */
import { fillWorktreePlaceholders, type AgentWorktree } from '../git/worktree-agent'
import type { Language } from '../i18n'
import { reviewColumn, sessionPhase, type SessionPhase } from './board'
import type { Feature, Ticket, WorkflowConfig } from './model'

export { sessionPhase } from './board'

export const defaultPrompts: Record<Language, string> = {
  de: 'Bearbeite {{datei}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}{{auftrag}}\n\nBerichte über Ergebnis, Prüfungen und offene Entscheidungen. Nenne auch Abweichungen.',
  en: 'Work on {{file}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\n{{references}}{{task}}\n\nReport the result, the checks you ran and open decisions. Include any deviations.'
}

export const planningTasks: Record<Language, string> = {
  de: '\n\nSchlage beim Grilling und beim Anlegen von Tickets für jedes Kriterium eine Prüfung mit erwartetem Ergebnis vor. Stimme die Prüftiefe mit mir nach Risiko ab. Nutze standard für die vereinbarte Prüfung, review zusätzlich für eine unabhängige Review und critical zusätzlich für eine menschliche Bestätigung. Schreibe direkt unter das Kriterium eine eigene Zeile `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. Referenz ist manual, studio oder workflow:ID@Version. Keine Befehle, keine Freigabe und kein Beleg.',
  en: '\n\nWhen grilling or drafting tickets, propose a check and expected outcome for each criterion. Agree on depth with me based on risk. Use standard for the planned check, review to add independent review and critical to require human confirmation as well. Add one line directly below the criterion in the form `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. The reference is manual, studio or workflow:ID@Version. Never include a command. A plan grants no permission and counts as no evidence.'
}

/**
 * Die erste Nachricht der Session, die ein eben angelegtes Feature mit dem
 * Nutzer klärt und daraus Spezifikation und Tickets macht.
 */
export const defaultFeaturePrompts: Record<Language, string> = {
  de:
    'Wir beginnen das Feature „{{name}}“ in {{ordner}}/. Dein Ticket ist {{ticket}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md, falls es sie gibt. Die Spezifikation steht in {{spezifikation}}.\n\n{{beschreibung}}Frag mich nach Ziel, Nutzern, Umfang, Grenzen und offenen Fragen, immer nur eine Frage auf einmal. Halte die Antworten in der Spezifikation fest und den Stand im Ticket. Wenn das Bild klar ist, schlag mir Tickets vor und lege sie nach meiner Zustimmung unter {{ordner}}/issues/ an.' +
    planningTasks.de,
  en:
    'We are starting the feature "{{name}}" in {{folder}}/. Your ticket is {{ticket}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first, if they exist. The spec is in {{spec}}.\n\n{{description}}Ask me about the goal, users, scope, limits and open questions, one question at a time. Record the answers in the spec and the progress in the ticket. Once the picture is clear, propose tickets and, after I agree, create them under {{folder}}/issues/.' +
    planningTasks.en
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
function taskFor(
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

const labels: Record<
  Language,
  { references: string; featureDocs: string; description: string; epicDescription: string; noFeatures: string }
> = {
  de: {
    references: 'Dateireferenzen:',
    featureDocs: 'die Dokumentation zum Feature',
    description: 'Bisherige Beschreibung:',
    epicDescription: 'Beschreibung:',
    noFeatures: 'noch keine Features'
  },
  en: {
    references: 'File references:',
    featureDocs: 'the feature documentation',
    description: 'Description so far:',
    epicDescription: 'Description:',
    noFeatures: 'no features yet'
  }
}

/** Das erste Ticket eines neuen Features, wenn dazu eine Session startet. Text der Datei, nicht der Oberfläche. */
export const firstTickets: Record<Language, { title: string; description: string; criteria: string[] }> = {
  de: {
    title: 'Erstes Konzept',
    description:
      'Ziel, Nutzer, Umfang, Grenzen und offene Fragen des Features gemeinsam klären und in der Spezifikation festhalten. Daraus die ersten Tickets ableiten.',
    criteria: [
      'Die Spezifikation beschreibt Ziel, Umfang und Grenzen.',
      'Offene Fragen sind beantwortet oder als Ticket festgehalten.',
      'Die ersten Tickets sind angelegt.'
    ]
  },
  en: {
    title: 'Initial concept',
    description:
      'Clarify the goal, users, scope, limits and open questions of the feature together and record them in the spec. Derive the first tickets from it.',
    criteria: [
      'The spec describes the goal, scope and limits.',
      'Open questions are answered or recorded as a ticket.',
      'The first tickets are created.'
    ]
  }
}

/**
 * Die Vorgabe für die erste Nachricht von „Neue Session“ im Board: der Rahmen
 * des Features, ohne Ticket. Die Session wartet auf die nächste Nachricht,
 * etwa einen Screenshot aus dem Test, und hält sich an den Workflow.
 */
export const defaultBoardPrompts: Record<Language, string> = {
  de:
    'Wir arbeiten am Feature „{{name}}“ in {{ordner}}/. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Die Spezifikation steht in {{spezifikation}}, die Tickets unter {{ordner}}/issues/.\n\n' +
    'Ich teste das Feature gerade und schicke dir gleich, was mir auffällt, oft als Screenshot. Warte auf meine nächste Nachricht. Kleine Korrekturen setzt du direkt um; wird daraus mehr, schlag mir zuerst ein Ticket unter {{ordner}}/issues/ vor.',
  en:
    'We are working on the feature "{{name}}" in {{folder}}/. Read CLAUDE.md and docs/agents/issue-tracker.md first. The spec is in {{spec}}, the tickets are under {{folder}}/issues/.\n\n' +
    'I am testing the feature and will send you what I notice next, often as a screenshot. Wait for my next message. Make small fixes directly; if it turns into more, first propose a ticket under {{folder}}/issues/.'
}

/**
 * Füllt den Text einer Vorlage für „Neue Session“ im Board. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`.
 */
export function boardSessionPrompt(
  text: string,
  feature: Pick<Feature, 'title' | 'path' | 'hasSpec'>,
  language: Language
): string {
  const spec = feature.hasSpec ? `${feature.path}/spec.md` : labels[language].featureDocs
  const values: Record<string, string> = {
    name: feature.title,
    ordner: feature.path,
    folder: feature.path,
    spezifikation: spec,
    spec
  }
  return fill(text, values)
}

/** Der Vermerk unter „Comments“, wenn „Feature einstellen“ ein offenes Ticket auf `wontfix` setzt. Text der Datei. */
export const sunsetNotes: Record<Language, (date: string, previous: string, reason: string) => string> = {
  de: (date, previous, reason) =>
    `${date}: Auf wontfix gesetzt, weil das Feature eingestellt wurde${reason ? ` (${reason})` : ''}. Status vorher: ${previous || 'keiner'}.`,
  en: (date, previous, reason) =>
    `${date}: Set to wontfix because the feature was sunset${reason ? ` (${reason})` : ''}. Previous status: ${previous || 'none'}.`
}

/** Der Vermerk unter „Comments“, wenn „Wiederbeleben“ ein Ticket aus `sunset_from` zurücksetzt. Text der Datei. */
export const reviveNotes: Record<Language, (date: string, status: string) => string> = {
  de: (date, status) => `${date}: Status ${status} wiederhergestellt, weil das Feature wiederbelebt wurde.`,
  en: (date, status) => `${date}: Status ${status} restored because the feature was revived.`
}

/** Überschrift der Kriterien in neuen Tickets und Abschnitt „Tickets“ in neuen `spec.md`. */
export const fileHeadings: Record<
  Language,
  { criteria: string; tickets: string; actual: string; expected: string; steps: string }
> = {
  de: {
    criteria: 'Abnahmekriterien',
    tickets: 'Tickets',
    actual: 'Was passiert',
    expected: 'Was passieren sollte',
    steps: 'Schritte zum Nachstellen'
  },
  en: {
    criteria: 'Acceptance criteria',
    tickets: 'Tickets',
    actual: 'What happens',
    expected: 'What should happen',
    steps: 'Steps to reproduce'
  }
}

/** Der Alternativtext eines Bildes in „Was passiert“ (workflow-board/42), `index` ab 1. Text der Datei. */
export const screenshotAlts: Record<Language, (index: number) => string> = {
  de: (index) => `Screenshot ${index}`,
  en: (index) => `Screenshot ${index}`
}

/** Welcher Abschnitt eines Bugs das ist, nach seiner Überschrift in einer der Sprachen; sonst `undefined`. */
export function bugSectionKey(heading: string): 'actual' | 'expected' | 'steps' | undefined {
  const wanted = heading.trim().toLowerCase()
  for (const headings of Object.values(fileHeadings)) {
    for (const key of ['actual', 'expected', 'steps'] as const) {
      if (headings[key].toLowerCase() === wanted) return key
    }
  }
  return undefined
}

/** Die Kriterien eines neuen Bug-Tickets. Text der Datei, nicht der Oberfläche. */
export const bugCriteria: Record<Language, string[]> = {
  de: [
    'Ein Test stellt den Fehler nach und läuft nach der Behebung durch.',
    'Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.'
  ],
  en: [
    'A test reproduces the bug and passes after the fix.',
    'Following the steps to reproduce no longer shows the bug.'
  ]
}

/** Setzt die Werte für `{{name}}`-Platzhalter ein; unbekannte bleiben stehen. */
const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match)

/** Was ein Ticket zum Füllen beiträgt; ein eben angelegtes gibt es so schon vor seiner Datei (Vorschau). */
/** `path` als Text: Die Vorschau im Dialog „Neues Ticket“ kennt nur den Pfad, den es bekommen wird. */
type PromptTicket = Pick<Ticket, 'type' | 'status' | 'stage' | 'references'> & { path: string }

/**
 * Füllt den Text einer Vorlage für ein Ticket. `{{auftrag}}` folgt erst der Phase aus Status und
 * Spalte, dann dem Typ (`sessionPhase`). Platzhalter gibt es deutsch und englisch:
 * `{{datei}}`/`{{file}}`, `{{spezifikation}}`/`{{spec}}`,
 * `{{referenzen}}`/`{{references}}`, `{{auftrag}}`/`{{task}}`, `{{ticket}}` (der Pfad,
 * wie `{{datei}}`; so gilt dasselbe Wort auch in Vorlagen für Features).
 */
export function sessionPrompt(
  text: string,
  ticket: PromptTicket,
  feature: Pick<Feature, 'path' | 'hasSpec'> | undefined,
  config: WorkflowConfig,
  language: Language
): string {
  const words = labels[language]
  const spec = feature?.hasSpec ? `${feature.path}/spec.md` : words.featureDocs
  const references = ticket.references.length
    ? `${words.references}\n${ticket.references.map((path) => `- ${path}`).join('\n')}\n\n`
    : ''
  const task = taskFor(ticket, sessionPhase(ticket, config), config, language)
  const values: Record<string, string> = {
    datei: ticket.path,
    file: ticket.path,
    ticket: ticket.path,
    spezifikation: spec,
    spec,
    referenzen: references,
    references,
    auftrag: task,
    task
  }
  return fill(text, values)
}

/**
 * Füllt den Text einer Vorlage für ein neues Feature. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`,
 * `{{beschreibung}}`/`{{description}}` (leer ohne Beschreibung), `{{ticket}}`
 * (das Ticket „Erstes Konzept“, sonst die Spezifikation).
 */
export function featureSessionPrompt(text: string, feature: PromptFeature, language: Language): string {
  const spec = `${feature.path}/spec.md`
  const description = feature.description.trim()
    ? `${labels[language].description} ${feature.description.trim()}\n\n`
    : ''
  const values: Record<string, string> = {
    name: feature.title,
    ordner: feature.path,
    folder: feature.path,
    spezifikation: spec,
    spec,
    beschreibung: description,
    description,
    ticket: feature.ticket ?? spec
  }
  return fill(text, values)
}

/** Ein Epic als Gegenstand des Prompts (workflow-board/57): `features` sind die nicht eingestellten. */
export interface PromptEpic {
  id: string
  title: string
  description: string
  features: readonly Pick<Feature, 'title' | 'path' | 'hasSpec'>[]
}

/**
 * Füllt den Text einer Vorlage für eine Session im Epic (Einstieg `epic-session`,
 * workflow-board/57). Platzhalter: `{{name}}`, `{{epic}}` (die ID aus `epic:`),
 * `{{beschreibung}}`/`{{description}}` (leer ohne Beschreibung) und `{{features}}`,
 * je Feature eine Zeile mit Titel und Spezifikation, sonst Ordner.
 */
function epicSessionPrompt(text: string, epic: PromptEpic, language: Language): string {
  const words = labels[language]
  const description = epic.description.trim() ? `${words.epicDescription} ${epic.description.trim()}\n\n` : ''
  const features = epic.features.length
    ? epic.features
        .map(({ title, path, hasSpec }) => `- ${title}: ${hasSpec ? `${path}/spec.md` : `${path}/`}`)
        .join('\n')
    : `- (${words.noFeatures})`
  const values: Record<string, string> = {
    name: epic.title,
    epic: epic.id,
    beschreibung: description,
    description,
    features
  }
  return fill(text, values)
}

/** Ein neues Feature, wie es „Neues Feature“ anlegt; `ticket` ist der Pfad von „Erstes Konzept“. */
export interface PromptFeature {
  title: string
  path: string
  description: string
  ticket?: string | undefined
}

/**
 * Füllt den Text einer Vorlage für eine Session ohne Feature (Einstieg
 * `session`, session-templates/07 und 08). Einziger Platzhalter:
 * `{{datei}}`/`{{file}}`, die Erwähnung der Datei (`@pfad`, wie beim Ziehen
 * aufs Terminal) bei „Neue Session mit Datei…“, sonst leer. Nutzt die Vorlage
 * ihn nicht, steht die Erwähnung am Anfang; ohne Vorlage (leerer Text) steht
 * nur sie da, mit Leerzeichen zum Weiterschreiben. Andere Platzhalter bleiben
 * stehen. Leerraum am Zeilenende, den ein leerer Platzhalter hinterlässt,
 * fällt weg, ebenso Leerzeilen am Anfang.
 */
export function freeSessionPrompt(text: string, file?: string): string {
  const mention = file ?? ''
  if (mention && !text.trim()) return `${mention} `
  const placed = /\{\{(datei|file)\}\}/.test(text)
  const filled = fill(text, { datei: mention, file: mention })
    .replace(/[ \t]+$/gm, '')
    .replace(/^\n+/, '')
  return mention && !placed ? `${mention}\n\n${filled}` : filled
}

/**
 * Wofür eine Vorlage gefüllt wird: ein Ticket (Karte, „Neues Ticket“, „Neuer
 * Bug“), ein neues Feature („Neues Feature“), das Board eines Features
 * („Neue Session“), ein Epic („Neue Session in diesem Epic“), eine Session
 * ohne Feature, mit oder ohne Datei, oder ein Worktree („Zusammenführen …“,
 * worktree-management/10). Je nach Art gelten die Platzhalter von
 * `sessionPrompt`, `featureSessionPrompt`, `boardSessionPrompt`,
 * `epicSessionPrompt`, `freeSessionPrompt` oder `fillWorktreePlaceholders`.
 */
export type PromptSubject =
  | { kind: 'ticket'; ticket: PromptTicket; feature: Pick<Feature, 'path' | 'hasSpec'> | undefined }
  | { kind: 'feature'; feature: PromptFeature }
  | { kind: 'board'; feature: Pick<Feature, 'title' | 'path' | 'hasSpec'> }
  | { kind: 'epic'; epic: PromptEpic }
  | { kind: 'session'; file?: string | undefined }
  | { kind: 'worktree'; worktree: Pick<AgentWorktree, 'name' | 'branch' | 'base'> }

/** Füllt den Text einer Vorlage für ihren Einstieg (session-templates/05). */
export function fillPrompt(text: string, subject: PromptSubject, config: WorkflowConfig, language: Language): string {
  if (subject.kind === 'ticket') return sessionPrompt(text, subject.ticket, subject.feature, config, language)
  if (subject.kind === 'feature') return featureSessionPrompt(text, subject.feature, language)
  if (subject.kind === 'session') return freeSessionPrompt(text, subject.file)
  if (subject.kind === 'epic') return epicSessionPrompt(text, subject.epic, language)
  if (subject.kind === 'worktree') return fillWorktreePlaceholders(text, subject.worktree)
  return boardSessionPrompt(text, subject.feature, language)
}

/** Der vorgeschlagene Name einer Session. */
export function sessionName(ticket: Ticket): string {
  return `#${ticket.number} ${ticket.title}`
}
