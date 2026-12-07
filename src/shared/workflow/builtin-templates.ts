/**
 * Der eingebaute Satz Session-Vorlagen (Herkunft `builtin`, „Vorgabe“;
 * .scratch/session-templates/spec.md, „Vorgaben statt stiller Migration“):
 * sechs Startvorlagen und drei Vorlagen, die den Text aus `prompt`,
 * `featurePrompt` und `boardPrompt` der Workflow-Konfiguration übernehmen.
 * Er gilt für Einstiege, die keine Datei-Vorlage anbietet (`templatesFor`), und
 * ist die Quelle, die der Reiter „Vorlagen“ als Dateien anlegt
 * (`seedBuiltinTemplates`). Rein: ohne Dateien und ohne Oberfläche.
 *
 * Platzhalter wie in `prompt.ts`, je Einstieg:
 * - Tickets (`ticket`, `bug-ticket`, `new-ticket`, `new-bug`): `{{datei}}`,
 *   `{{spezifikation}}`, `{{referenzen}}`, `{{auftrag}}`, `{{ticket}}` (= Datei).
 * - Features (`new-feature`): `{{name}}`, `{{ordner}}`, `{{spezifikation}}`,
 *   `{{beschreibung}}`, `{{ticket}}`.
 * - Session im Feature (`feature-session`): `{{name}}`, `{{ordner}}`, `{{spezifikation}}`.
 * Vorlagen für mehrere Arten von Einstiegen (Grilling, Recherche) nutzen nur
 * `{{ticket}}` und `{{spezifikation}}`, die in beiden gelten.
 */
import { messagesFor, type Language } from '../i18n'
import { reviewColumn } from './board'
import type { WorkflowConfig } from './model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from './prompt'
import type { SessionTemplate, TemplateEntry } from './templates'

/** Was der eingebaute Satz von der Workflow-Konfiguration braucht. */
export type BuiltinSource = Pick<WorkflowConfig, 'columns' | 'mapping' | 'fallback' | 'sessionTarget' | 'prompt' | 'featurePrompt' | 'boardPrompt'>

/** Die IDs des eingebauten Satzes, in der Folge, in der sie angelegt werden. */
export const builtinTemplateIds = [
  'neue-session',
  'grilling',
  'umsetzen',
  'review',
  'bug-diagnose',
  'recherche',
  'ticket-bearbeiten',
  'feature-klaeren',
  'feature-testen'
] as const

interface Words {
  prompt: string
}

/** Die Texte der sechs Startvorlagen, je Sprache. Namen und Beschreibungen stehen im Katalog der Oberfläche. */
const starters: Record<Language, Record<'neue-session' | 'grilling' | 'umsetzen' | 'review' | 'bug-diagnose' | 'recherche', Words>> = {
  de: {
    'neue-session': {
      prompt:
        'Wir arbeiten am Feature „{{name}}“ in {{ordner}}/. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Die Spezifikation steht in {{spezifikation}}, die Tickets unter {{ordner}}/issues/.\n\nWarte auf meine nächste Nachricht.'
    },
    grilling: {
      prompt:
        '/grilling {{ticket}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\nFrag mich, immer nur eine Frage auf einmal. Halte jede Entscheidung in der Spezifikation fest und offene Fragen unter „Comments“ im Ticket.'
    },
    umsetzen: {
      prompt:
        '/tdd Setze {{datei}} um.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}{{auftrag}}\n\nBerichte über Ergebnis, Prüfungen und offene Entscheidungen. Ergänze Abweichungen unter „Comments“.'
    },
    review: {
      prompt:
        '/code-review Prüfe die Arbeit zu {{datei}} gegen {{spezifikation}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md, Abschnitt zur Nachprüfung. Prüfe jedes abgehakte Kriterium selbst, statt dem Haken zu glauben. Stimmt alles, schließ das Ticket; sonst halte unter „Comments“ fest, was fehlt, und gib es zurück zum Bauen.'
    },
    'bug-diagnose': {
      prompt:
        '/diagnosing-bugs {{datei}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}Stelle den Fehler zuerst mit einem scheiternden Test nach, bevor du ihn behebst.\n\n{{auftrag}}'
    },
    recherche: {
      prompt:
        '/research Kläre die offene Frage zu {{ticket}} anhand von Primärquellen.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran. Halte Befunde und offene Punkte in der Spezifikation oder im Ticket fest.'
    }
  },
  en: {
    'neue-session': {
      prompt:
        'We are working on the feature "{{name}}" in {{folder}}/. Read CLAUDE.md and docs/agents/issue-tracker.md first. The spec is in {{spec}}, the tickets are under {{folder}}/issues/.\n\nWait for my next message.'
    },
    grilling: {
      prompt:
        '/grilling {{ticket}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\nAsk me one question at a time. Record every decision in the spec and open questions under "Comments" in the ticket.'
    },
    umsetzen: {
      prompt:
        '/tdd Implement {{file}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\n{{references}}{{task}}\n\nReport the result, the checks you ran and open decisions. Add deviations under "Comments".'
    },
    review: {
      prompt:
        '/code-review Review the work for {{file}} against {{spec}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first, the part on reviewing. Verify every ticked criterion yourself instead of trusting the tick. If everything holds, close the ticket; otherwise record under "Comments" what is missing and send it back to build.'
    },
    'bug-diagnose': {
      prompt:
        '/diagnosing-bugs {{file}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\n{{references}}Reproduce the bug with a failing test before you fix it.\n\n{{task}}'
    },
    recherche: {
      prompt:
        '/research Answer the open question in {{ticket}} using primary sources.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}. Record findings and open points in the spec or the ticket.'
    }
  }
}

/** Ein Text der Konfiguration, wenn dort einer steht, sonst die Vorgabe der Sprache. */
const configured = (value: string | undefined, fallback: string): string => (value && value.trim() ? value : fallback)

/**
 * Der eingebaute Satz in der Sprache der App (neun Vorlagen, Herkunft
 * `builtin`, feste IDs, in der Folge von `builtinTemplateIds`).
 *
 * `source` ist die Workflow-Konfiguration: Aus ihr kommen die Spalte
 * „Nachprüfen“ (Ziel von „Umsetzen“, fehlt sie, bleibt `target` weg) und,
 * wenn `adoptPrompts` gilt, die Texte von „Ticket bearbeiten“, „Feature
 * klären“ und „Feature testen“ (`prompt`, `featurePrompt`, `boardPrompt`).
 * Mit `adoptPrompts: false` gelten dafür die Vorgaben der Sprache; so
 * verfährt die App, sobald es Datei-Vorlagen gibt: Die alten Schlüssel sind
 * dann keine Quelle mehr.
 */
export function builtinTemplates(language: Language, source: BuiltinSource, adoptPrompts = true): SessionTemplate[] {
  const own = starters[language]
  const labels = messagesFor(language).workflow.templates.builtin
  const review = reviewColumn(source as WorkflowConfig)
  const make = (
    id: (typeof builtinTemplateIds)[number],
    words: Words,
    entries: TemplateEntry[],
    defaults: TemplateEntry[] = [],
    target?: string
  ): SessionTemplate => ({ id, origin: 'builtin', ...labels[id], ...words, entries, defaults, ...(target === undefined ? {} : { target }) })
  return [
    make('neue-session', own['neue-session'], ['feature-session'], ['feature-session']),
    make('grilling', own.grilling, ['ticket', 'new-feature']),
    make('umsetzen', own.umsetzen, ['ticket', 'new-ticket'], [], review?.id),
    make('review', own.review, ['ticket']),
    make('bug-diagnose', own['bug-diagnose'], ['bug-ticket', 'new-bug'], ['bug-ticket', 'new-bug']),
    make('recherche', own.recherche, ['ticket', 'new-feature']),
    make(
      'ticket-bearbeiten',
      { prompt: adoptPrompts ? configured(source.prompt, defaultPrompts[language]) : defaultPrompts[language] },
      ['ticket', 'new-ticket'],
      ['ticket', 'new-ticket']
    ),
    make(
      'feature-klaeren',
      { prompt: adoptPrompts ? configured(source.featurePrompt, defaultFeaturePrompts[language]) : defaultFeaturePrompts[language] },
      ['new-feature'],
      ['new-feature']
    ),
    make(
      'feature-testen',
      { prompt: adoptPrompts ? configured(source.boardPrompt, defaultBoardPrompts[language]) : defaultBoardPrompts[language] },
      ['feature-session']
    )
  ]
}
