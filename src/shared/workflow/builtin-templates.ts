/**
 * Der eingebaute Satz Session-Vorlagen (Herkunft `builtin`, „Vorgabe“;
 * .scratch/session-templates/spec.md, „Vorgaben statt stiller Migration“):
 * sechs Startvorlagen, drei Vorlagen, die den Text aus `prompt`,
 * `featurePrompt` und `boardPrompt` der Workflow-Konfiguration übernehmen,
 * eine für die Session im Epic, vier für Sessions ohne Feature und eine an
 * einem Worktree.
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
 * - Session im Epic (`epic-session`, workflow-board/57): `{{name}}`, `{{epic}}`,
 *   `{{beschreibung}}`, `{{features}}`.
 * - Session ohne Feature (`session`): nur `{{datei}}`, die Datei aus dem
 *   Explorer, sonst leer; ohne den Platzhalter steht sie am Anfang.
 * - Worktree (`worktree`, „Zusammenführen …“): `{{worktree}}`, `{{branch}}`,
 *   `{{base}}` (worktree-management/07), ohne Branch oder Basis leer.
 * Vorlagen für mehrere Arten von Einstiegen (Grilling, Recherche) nutzen nur
 * `{{ticket}}` und `{{spezifikation}}`, die in beiden gelten.
 *
 * Für `session` gibt es eigene Vorlagen (session-templates/07), auch für
 * Grilling und Recherche: Eine Vorlage hat einen Text für alle ihre
 * Einstiege, und ohne Ticket und Spezifikation lässt sich „Halte es im
 * Ticket fest“ nicht sinnvoll füllen. Zudem setzte die Datei aus dem Explorer
 * ihre Erwähnung sonst vor den Skill (`@pfad /grilling`); diese Vorlagen
 * nennen sie darum mit `{{datei}}` hinter dem Skill.
 */
import { messagesFor, type Language } from '../i18n'
import { reviewColumn } from './board'
import type { WorkflowConfig } from './model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from './prompt'
import type { SessionTemplate, TemplateEntry } from './templates'

/** Was der eingebaute Satz von der Workflow-Konfiguration braucht. */
type BuiltinSource = Pick<
  WorkflowConfig,
  'columns' | 'mapping' | 'fallback' | 'sessionTarget' | 'prompt' | 'featurePrompt' | 'boardPrompt'
>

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
  'feature-testen',
  'neue-session-epic',
  'idee-zu-feature',
  'worktree-vorbereiten',
  'grilling-ohne-ticket',
  'recherche-ohne-ticket',
  'worktree-zusammenfuehren'
] as const

/** Die Vorlagen nur für `session` (Session ohne Feature), mit eigenem Text je Sprache. */
type FreeId = 'idee-zu-feature' | 'worktree-vorbereiten' | 'grilling-ohne-ticket' | 'recherche-ohne-ticket'

interface Words {
  prompt: string
}

/** Die Texte der sechs Startvorlagen, je Sprache. Namen und Beschreibungen stehen im Katalog der Oberfläche. */
const starters: Record<
  Language,
  Record<'neue-session' | 'grilling' | 'umsetzen' | 'review' | 'bug-diagnose' | 'recherche', Words>
> = {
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

/**
 * Die Texte der Vorlagen für Sessions ohne Feature (spec.md, „Vorgaben für
 * `session`“). Ohne Ticket- und Feature-Platzhalter; `{{datei}}` steht nur
 * hinter einem Skill, sonst kommt die Datei von selbst an den Anfang.
 */
const free: Record<Language, Record<FreeId, Words>> = {
  de: {
    'idee-zu-feature': {
      prompt:
        'Ich habe eine Idee, die wir zuerst gemeinsam ausarbeiten. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md.\n\nFrag mich nach Ziel, Nutzern, Umfang, Grenzen und offenen Fragen, immer nur eine Frage auf einmal. Wenn das Bild klar ist, schlag mir vor, zu welchem Bereich unter .scratch/ die Idee gehört oder ob sie einen neuen braucht, und welche Tickets daraus werden. Lege nach meiner Zustimmung Feature, spec.md und Tickets nach docs/agents/issue-tracker.md an.\n\nWarte auf meine nächste Nachricht mit der Idee.'
    },
    'worktree-vorbereiten': {
      prompt:
        'Bereite diesen Ordner für die Arbeit vor. Lies zuerst CLAUDE.md und, falls es sie gibt, docs/agents/.\n\nInstalliere die Abhängigkeiten und prüfe, ob Build und Tests laufen, mit den Befehlen, die das Projekt dafür vorsieht. Berichte kurz, was du getan hast und was nicht klappte.\n\nSetze danach nichts um, sondern warte auf meinen Auftrag.'
    },
    'grilling-ohne-ticket': {
      prompt:
        '/grilling {{datei}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Es gibt noch kein Ticket: Frag mich zuerst, worum es geht.\n\nFrag mich, immer nur eine Frage auf einmal. Fasse am Ende Entscheidungen und offene Fragen zusammen und schlag vor, wo wir sie festhalten.'
    },
    'recherche-ohne-ticket': {
      prompt:
        '/research {{datei}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Es gibt noch kein Ticket: Frag mich zuerst nach der Frage, wenn sie nicht schon feststeht.\n\nKläre sie anhand von Primärquellen. Halte Befunde und offene Punkte fest und schlag vor, wo sie hingehören.'
    }
  },
  en: {
    'idee-zu-feature': {
      prompt:
        'I have an idea that we will work out together first. Read CLAUDE.md and docs/agents/issue-tracker.md first.\n\nAsk me about the goal, users, scope, limits and open questions, one question at a time. Once the picture is clear, propose which area under .scratch/ the idea belongs to or whether it needs a new one, and which tickets come out of it. After I agree, create the feature, spec.md and tickets following docs/agents/issue-tracker.md.\n\nWait for my next message with the idea.'
    },
    'worktree-vorbereiten': {
      prompt:
        'Prepare this folder for work. Read CLAUDE.md first and, if it exists, docs/agents/.\n\nInstall the dependencies and check that the build and the tests run, with the commands the project provides for it. Report briefly what you did and what did not work.\n\nDo not implement anything after that; wait for my instructions.'
    },
    'grilling-ohne-ticket': {
      prompt:
        '/grilling {{file}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. There is no ticket yet: first ask me what it is about.\n\nAsk me one question at a time. At the end, sum up the decisions and open questions and propose where to record them.'
    },
    'recherche-ohne-ticket': {
      prompt:
        '/research {{file}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. There is no ticket yet: first ask me for the question unless it is already clear.\n\nAnswer it using primary sources. Record findings and open points and propose where they belong.'
    }
  }
}

/**
 * Der Text von „Worktree zusammenführen“ (worktree-management/10, Spec Q4 und
 * Q16): Die Session arbeitet im Worktree und führt ihn zusammen, wie es die
 * Agenten-Datei des Projekts vorsieht; Minimap merged nie selbst. Branch und
 * Basis stehen je auf einer Zeile, damit der Text auch ohne sie (detached,
 * Basis unbekannt) eine Anweisung bleibt. Aufräumen bleibt bei Minimap (Q17).
 */
const merge: Record<Language, Words> = {
  de: {
    prompt:
      'Führe den Worktree {{worktree}} zusammen. Lies zuerst CLAUDE.md (oder AGENTS.md) und, falls es sie gibt, docs/agents/: Dort steht, wie dieses Projekt Arbeit zusammenführt.\n\nBranch: {{branch}}\nBasis: {{base}}\nFehlt Branch oder Basis, finde sie mit git heraus oder frag mich.\n\n1. Übernimm den aktuellen Stand der Basis in diesen Branch, so wie das Projekt es vorsieht (Merge oder Rebase).\n2. Löse Konflikte. Ist eine Lösung nicht eindeutig, frag mich, statt zu raten.\n3. Prüfe mit den Befehlen, die das Projekt vorsieht, und behebe, was dabei scheitert. Committe auf diesem Branch.\n4. Führe dann zusammen, wie es die Agenten-Datei vorsieht: lokal in die Basis mergen (sie ist meist im Hauptordner ausgecheckt, nicht hier) oder einen Pull Request öffnen. Sagt sie nichts dazu, frag mich, welches von beiden.\n\nLösche weder den Worktree noch den Branch; aufräumen tue ich danach in Minimap. Berichte zum Schluss, was du getan hast und was offen ist.'
  },
  en: {
    prompt:
      'Merge the worktree {{worktree}}. Read CLAUDE.md (or AGENTS.md) first and, if it exists, docs/agents/: they say how this project merges work.\n\nBranch: {{branch}}\nBase: {{base}}\nIf the branch or the base is missing, find it out with git or ask me.\n\n1. Bring the current state of the base into this branch, the way the project does it (merge or rebase).\n2. Resolve conflicts. If a resolution is not clear, ask me instead of guessing.\n3. Check with the commands the project provides and fix what fails. Commit on this branch.\n4. Then merge the way the agent file says: merge locally into the base (it is usually checked out in the main folder, not here) or open a pull request. If it says nothing about it, ask me which of the two.\n\nDo not remove the worktree or delete the branch; I will clean up in Minimap afterwards. At the end, report what you did and what is still open.'
  }
}

/** Der Text der Vorlage für eine Session im Epic, je Sprache. */
const epicWords: Record<Language, Words> = {
  de: {
    prompt:
      'Wir arbeiten am Epic „{{name}}“. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md.\n\n{{beschreibung}}Zum Epic gehören diese Features, jedes mit seinen Tickets unter <Ordner>/issues/:\n{{features}}\n\nEin Feature gehört zum Epic durch die Zeile epic: "{{epic}}" in der Frontmatter seiner spec.md.\n\nWarte auf meine nächste Nachricht.'
  },
  en: {
    prompt:
      'We are working on the epic "{{name}}". Read CLAUDE.md and docs/agents/issue-tracker.md first.\n\n{{description}}These features belong to the epic, each with its tickets under <folder>/issues/:\n{{features}}\n\nA feature belongs to the epic through the line epic: "{{epic}}" in the frontmatter of its spec.md.\n\nWait for my next message.'
  }
}

/** Ein Text der Konfiguration, wenn dort einer steht, sonst die Vorgabe der Sprache. */
const configured = (value: string | undefined, fallback: string): string => (value && value.trim() ? value : fallback)

/**
 * Der eingebaute Satz in der Sprache der App (fünfzehn Vorlagen, Herkunft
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
  ): SessionTemplate => ({
    id,
    origin: 'builtin',
    ...labels[id],
    ...words,
    entries,
    defaults,
    ...(target === undefined ? {} : { target })
  })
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
      {
        prompt: adoptPrompts
          ? configured(source.featurePrompt, defaultFeaturePrompts[language])
          : defaultFeaturePrompts[language]
      },
      ['new-feature'],
      ['new-feature']
    ),
    make(
      'feature-testen',
      {
        prompt: adoptPrompts
          ? configured(source.boardPrompt, defaultBoardPrompts[language])
          : defaultBoardPrompts[language]
      },
      ['feature-session']
    ),
    make('neue-session-epic', epicWords[language], ['epic-session'], ['epic-session']),
    // Session ohne Feature: keine ist Standard, der Hauptknopf startet ohne Vorlage.
    make('idee-zu-feature', free[language]['idee-zu-feature'], ['session']),
    make('worktree-vorbereiten', free[language]['worktree-vorbereiten'], ['session']),
    make('grilling-ohne-ticket', free[language]['grilling-ohne-ticket'], ['session']),
    make('recherche-ohne-ticket', free[language]['recherche-ohne-ticket'], ['session']),
    // An einem Worktree (worktree-management/10): dort Standard.
    make('worktree-zusammenfuehren', merge[language], ['worktree'], ['worktree'])
  ]
}
