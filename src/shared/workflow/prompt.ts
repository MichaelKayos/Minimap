/**
 * Die erste Nachricht einer Session aus einem Ticket. Sie geht an `claude` und
 * kommt darum nicht aus dem Katalog der Oberfläche (src/shared/i18n/index.ts):
 * Die Vorlage ist Teil der Workflow-Einstellungen, die Nutzer ändern können.
 * Nur die Vorgabe richtet sich nach der Sprache beim ersten Öffnen.
 *
 * Wiederholte Sätze der Vorgaben sind Bausteine des Prompt-Katalogs (`{{baustein:…}}`, cli-aufrufe/23). Jede
 * Funktion hier füllt sie mit `texts`, den wirksamen Prompttexten; ohne Angabe gelten die Vorgaben der Sprache.
 */
import { fillWorktreePlaceholders, type AgentWorktree } from '../git/worktree-agent'
import type { Language } from '../i18n'
import { catalogueTexts, type PromptTextOf } from '../prompts/text-of'
import { substitute } from '../template-variables/substitute'
import type { PromptEpic, PromptFeature, PromptTicket } from '../template-variables/types'
import type { Feature, Ticket, WorkflowConfig } from './model'
import { planningTasks } from './session-tasks'

export { sessionPhase } from './board'
export type { PromptEpic, PromptFeature } from '../template-variables/types'

export const defaultPrompts: Record<Language, string> = {
  de: 'Bearbeite {{datei}}.\n\n{{baustein:claude-md-zuerst}}. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}{{auftrag}}\n\n{{baustein:bericht}}. Nenne auch Abweichungen.',
  en: 'Work on {{file}}.\n\n{{baustein:claude-md-zuerst}}. Use {{spec}}.\n\n{{references}}{{task}}\n\n{{baustein:bericht}}. Include any deviations.'
}

/**
 * Die erste Nachricht der Session, die ein eben angelegtes Feature mit dem
 * Nutzer klärt und daraus Spezifikation und Tickets macht.
 */
export const defaultFeaturePrompts: Record<Language, string> = {
  de:
    'Wir beginnen das Feature „{{name}}“ in {{ordner}}/. Dein Ticket ist {{ticket}}.\n\n{{baustein:claude-md-zuerst}}, falls es sie gibt. Die Spezifikation steht in {{spezifikation}}.\n\n{{beschreibung}}Frag mich nach Ziel, Nutzern, Umfang, Grenzen und offenen Fragen, {{baustein:eine-frage}}. Halte die Antworten in der Spezifikation fest und den Stand im Ticket. Wenn das Bild klar ist, schlag mir Tickets vor und lege sie nach meiner Zustimmung unter {{ordner}}/issues/ an.' +
    planningTasks.de,
  en:
    'We are starting the feature "{{name}}" in {{folder}}/. Your ticket is {{ticket}}.\n\n{{baustein:claude-md-zuerst}}, if they exist. The spec is in {{spec}}.\n\n{{description}}Ask me about the goal, users, scope, limits and open questions, {{baustein:eine-frage}}. Record the answers in the spec and the progress in the ticket. Once the picture is clear, propose tickets and, after I agree, create them under {{folder}}/issues/.' +
    planningTasks.en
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
    'Wir arbeiten am Feature „{{name}}“ in {{ordner}}/. {{baustein:claude-md-zuerst}}. Die Spezifikation steht in {{spezifikation}}, die Tickets unter {{ordner}}/issues/.\n\n' +
    'Ich teste das Feature gerade und schicke dir gleich, was mir auffällt, oft als Screenshot. {{baustein:warten}}. Kleine Korrekturen setzt du direkt um; wird daraus mehr, schlag mir zuerst ein Ticket unter {{ordner}}/issues/ vor.',
  en:
    'We are working on the feature "{{name}}" in {{folder}}/. {{baustein:claude-md-zuerst}}. The spec is in {{spec}}, the tickets are under {{folder}}/issues/.\n\n' +
    'I am testing the feature and will send you what I notice next, often as a screenshot. {{baustein:warten}}. Make small fixes directly; if it turns into more, first propose a ticket under {{folder}}/issues/.'
}

/** Ein Feature als Gegenstand von „Neue Session“ im Board; `epic` für `{{epic-titel}}`. */
type BoardFeature = Pick<Feature, 'title' | 'path' | 'hasSpec'> & Partial<Pick<Feature, 'epic'>>

/** Das Feature eines Tickets; Titel und Epic für `{{feature}}` und `{{epic-titel}}`. */
type TicketFeature = Pick<Feature, 'path' | 'hasSpec'> & Partial<Pick<Feature, 'title' | 'epic'>>

/**
 * Füllt den Text einer Vorlage für „Neue Session“ im Board. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`, dazu `{{feature}}`,
 * `{{feature-ordner}}` und `{{epic-titel}}` (Titel aus `config`, sonst die ID).
 */
export function boardSessionPrompt(
  text: string,
  feature: BoardFeature,
  language: Language,
  config?: WorkflowConfig,
  texts: PromptTextOf = catalogueTexts(language)
): string {
  return substitute(text, 'board-session', { feature, language, config, texts }).text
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
  feature: TicketFeature | undefined,
  config: WorkflowConfig,
  language: Language,
  texts: PromptTextOf = catalogueTexts(language)
): string {
  return substitute(text, 'ticket-session', { ticket, feature, config, language, texts }).text
}

/**
 * Füllt den Text einer Vorlage für ein neues Feature. Platzhalter: `{{name}}`,
 * `{{ordner}}`/`{{folder}}`, `{{spezifikation}}`/`{{spec}}`,
 * `{{beschreibung}}`/`{{description}}` (leer ohne Beschreibung), `{{ticket}}`
 * (das Ticket „Erstes Konzept“, sonst die Spezifikation).
 */
export function featureSessionPrompt(
  text: string,
  feature: PromptFeature,
  language: Language,
  texts: PromptTextOf = catalogueTexts(language)
): string {
  return substitute(text, 'feature-session', { newFeature: feature, language, texts }).text
}

/**
 * Füllt den Text einer Vorlage für eine Session im Epic (Einstieg `epic-session`,
 * workflow-board/57). Platzhalter: `{{name}}`, `{{epic}}` (die ID aus `epic:`),
 * `{{beschreibung}}`/`{{description}}` (leer ohne Beschreibung) und `{{features}}`,
 * je Feature eine Zeile mit Titel und Spezifikation, sonst Ordner.
 */
function epicSessionPrompt(text: string, epic: PromptEpic, language: Language, texts: PromptTextOf): string {
  return substitute(text, 'epic-session', { epic, language, texts }).text
}

/**
 * Füllt den Text einer Vorlage für eine Session ohne Feature (Einstieg
 * `session`, session-templates/07 und 08). Einziger Platzhalter:
 * `{{datei}}`/`{{file}}`, die Erwähnung der Datei (`@pfad`, wie beim Ziehen
 * aufs Terminal) bei „Neue Session mit Datei…“, sonst leer. Nutzt die Vorlage
 * ihn nicht, steht die Erwähnung am Anfang; ohne Vorlage (leerer Text) steht
 * nur sie da, mit Leerzeichen zum Weiterschreiben. Andere Platzhalter bleiben
 * stehen. Leerraum am Zeilenende, den ein leerer Platzhalter hinterlässt,
 * fällt weg, ebenso Leerzeilen am Anfang. Bausteine nur mit `texts`: Die Session
 * ohne Feature kennt keine Sprache.
 */
export function freeSessionPrompt(text: string, file?: string, texts?: PromptTextOf): string {
  const mention = file ?? ''
  if (mention && !text.trim()) return `${mention} `
  const { text: substituted, used } = substitute(text, 'free-session', { file: mention, texts })
  const filled = substituted.replace(/[ \t]+$/gm, '').replace(/^\n+/, '')
  return mention && !used.includes('file') ? `${mention}\n\n${filled}` : filled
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
  | { kind: 'ticket'; ticket: PromptTicket; feature: TicketFeature | undefined }
  | { kind: 'feature'; feature: PromptFeature }
  | { kind: 'board'; feature: BoardFeature }
  | { kind: 'epic'; epic: PromptEpic }
  | { kind: 'session'; file?: string | undefined }
  | { kind: 'worktree'; worktree: Pick<AgentWorktree, 'name' | 'branch' | 'base'> }

/** Füllt den Text einer Vorlage für ihren Einstieg (session-templates/05), Bausteine mit `texts`. */
export function fillPrompt(
  text: string,
  subject: PromptSubject,
  config: WorkflowConfig,
  language: Language,
  texts: PromptTextOf = catalogueTexts(language)
): string {
  if (subject.kind === 'ticket') return sessionPrompt(text, subject.ticket, subject.feature, config, language, texts)
  if (subject.kind === 'feature') return featureSessionPrompt(text, subject.feature, language, texts)
  if (subject.kind === 'session') return freeSessionPrompt(text, subject.file, texts)
  if (subject.kind === 'epic') return epicSessionPrompt(text, subject.epic, language, texts)
  if (subject.kind === 'worktree') return fillWorktreePlaceholders(text, subject.worktree, texts)
  return boardSessionPrompt(text, subject.feature, language, config, texts)
}

/** Der vorgeschlagene Name einer Session. */
export function sessionName(ticket: Ticket): string {
  return `#${ticket.number} ${ticket.title}`
}
