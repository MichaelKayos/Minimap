/**
 * Der eingebaute Satz Session-Vorlagen (Herkunft `builtin`, „Vorgabe“;
 * .scratch/session-templates/spec.md, „Vorgaben statt stiller Migration“):
 * sieben Startvorlagen, drei Vorlagen, die den Text aus `prompt`,
 * `featurePrompt` und `boardPrompt` der Workflow-Konfiguration übernehmen,
 * eine für die Session im Epic, vier für Sessions ohne Feature, eine an
 * einem Worktree, „Clickdummy“ für „Prototyp erstellen“ im Studio
 * (`prototype`, design-studio/08) und zwei für den Autopiloten
 * (always-on-agents/05).
 * Er gilt für Einstiege, die keine Datei-Vorlage anbietet (`templatesFor`), und
 * ist die Quelle, die der Reiter „Vorlagen“ als Dateien anlegt
 * (`seedBuiltinTemplates`). Rein: ohne Dateien und ohne Oberfläche.
 *
 * Platzhalter wie in `prompt.ts`, je Einstieg:
 * - Tickets (`ticket`, `bug-ticket`, `new-ticket`, `new-bug`, `auto-ticket`,
 *   `auto-bug-ticket`): `{{datei}}`,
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
 * - „Prototyp erstellen“ im Studio (`prototype`): ohne Platzhalter.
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
import { CHECK_RED_LINE } from '../autopilot/check-red'
import { messagesFor, type Language } from '../i18n'
import { reviewColumn } from './board'
import type { WorkflowConfig } from './model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts, planningTasks, reviewTasks } from './prompt'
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
  'nacharbeit',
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
  'worktree-zusammenfuehren',
  'clickdummy',
  'automatisch-umsetzen',
  'bug-automatisch-beheben',
  'knapp'
] as const

/** Die Vorlagen ohne Feature (`session`, dazu `prototype` für das Studio), mit eigenem Text je Sprache. */
type FreeId =
  | 'idee-zu-feature'
  | 'worktree-vorbereiten'
  | 'grilling-ohne-ticket'
  | 'recherche-ohne-ticket'
  | 'clickdummy'

/** Die Vorlagen, die der Autopilot ohne Klick startet (`auto-ticket`, `auto-bug-ticket`). */
type AutoId = 'automatisch-umsetzen' | 'bug-automatisch-beheben'

interface Words {
  prompt: string
}

/**
 * Der Text von „Knapp“ (session-templates/13, nach dem Vorbild von FreeHands
 * `prompt.md`): drei beschreibende Zeilen zu Umgebung, Ticket und Prüfung, kein
 * Weg und keine Schritte. Die Prüfbefehle nennt er nicht selbst, er verweist auf
 * die Agenten-Dateien des Projekts: Die Vorlage gilt in jedem Projekt.
 */
const concise: Record<Language, Words> = {
  de: {
    prompt:
      'Du arbeitest in einer Minimap-Umgebung, einem Projektordner mit Tickets unter .scratch/.\nDas Ticket ist {{datei}}, die Spezifikation {{spezifikation}}.\nWie das Projekt arbeitet und prüft, steht in CLAUDE.md oder AGENTS.md; erledigt ist das Ticket, wenn die Prüfungen dort grün sind.'
  },
  en: {
    prompt:
      'You are working in a Minimap environment, a project folder with tickets under .scratch/.\nThe ticket is {{file}}, the spec is {{spec}}.\nHow the project works and checks is in CLAUDE.md or AGENTS.md; the ticket is done when the checks named there are green.'
  }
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
        '/grilling {{ticket}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\nFrag mich, immer nur eine Frage auf einmal. Halte jede Entscheidung in der Spezifikation fest und offene Fragen unter „Comments“ im Ticket.' +
        planningTasks.de
    },
    umsetzen: {
      prompt:
        '/tdd Setze {{datei}} um.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Ziehe {{spezifikation}} heran.\n\n{{referenzen}}{{auftrag}}\n\nSchreibe unter jedes abgehakte Kriterium einen Beleg im Format `  - Beleg: <art> · <text> · <commit>` mit dem Commit, auf dem du geprüft hast.\n\nBerichte über Ergebnis, Prüfungen und offene Entscheidungen. Ergänze Abweichungen unter „Comments“.'
    },
    review: {
      prompt:
        '/code-review Prüfe die Arbeit zu {{datei}} gegen {{spezifikation}}.\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md, Abschnitt zur Nachprüfung. ' +
        reviewTasks.de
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
        '/grilling {{ticket}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\nAsk me one question at a time. Record every decision in the spec and open questions under "Comments" in the ticket.' +
        planningTasks.en
    },
    umsetzen: {
      prompt:
        '/tdd Implement {{file}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. Use {{spec}}.\n\n{{references}}{{task}}\n\nUnder each ticked criterion, record evidence as `  - Beleg: <art> · <text> · <commit>` with the commit you checked.\n\nReport the result, the checks you ran and open decisions. Add deviations under "Comments".'
    },
    review: {
      prompt:
        '/code-review Review the work for {{file}} against {{spec}}.\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first, the part on reviewing. ' +
        reviewTasks.en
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
        'Ich habe eine Idee, die wir zuerst gemeinsam ausarbeiten. Lies zuerst CLAUDE.md und docs/agents/issue-tracker.md.\n\nFrag mich nach Ziel, Nutzern, Umfang, Grenzen und offenen Fragen, immer nur eine Frage auf einmal. Wenn das Bild klar ist, schlag mir vor, zu welchem Bereich unter .scratch/ die Idee gehört oder ob sie einen neuen braucht, und welche Tickets daraus werden. Lege nach meiner Zustimmung Feature, spec.md und Tickets nach docs/agents/issue-tracker.md an.\n\nWarte auf meine nächste Nachricht mit der Idee.' +
        planningTasks.de
    },
    'worktree-vorbereiten': {
      prompt:
        'Bereite diesen Ordner für die Arbeit vor. Lies zuerst CLAUDE.md und, falls es sie gibt, docs/agents/.\n\nInstalliere die Abhängigkeiten und prüfe, ob Build und Tests laufen, mit den Befehlen, die das Projekt dafür vorsieht. Berichte kurz, was du getan hast und was nicht klappte.\n\nSetze danach nichts um, sondern warte auf meinen Auftrag.'
    },
    'grilling-ohne-ticket': {
      prompt:
        '/grilling {{datei}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Es gibt noch kein Ticket: Frag mich zuerst, worum es geht.\n\nFrag mich, immer nur eine Frage auf einmal. Fasse am Ende Entscheidungen und offene Fragen zusammen und schlag vor, wo wir sie festhalten.' +
        planningTasks.de
    },
    'recherche-ohne-ticket': {
      prompt:
        '/research {{datei}}\n\nLies zuerst CLAUDE.md und docs/agents/issue-tracker.md. Es gibt noch kein Ticket: Frag mich zuerst nach der Frage, wenn sie nicht schon feststeht.\n\nKläre sie anhand von Primärquellen. Halte Befunde und offene Punkte fest und schlag vor, wo sie hingehören.'
    },
    // „Prototyp erstellen“ im Reiter „Studio“ (design-studio/08, Q8): Die Datei erkennt das Studio als Clickdummy.
    clickdummy: {
      prompt:
        'Baue einen Clickdummy: eine klickbare HTML-Datei unter .scratch/<bereich>/prototype/<thema>/clickdummy.html. Lies zuerst CLAUDE.md und, falls es sie gibt, docs/agents/.\n\nFrag mich zuerst nach Bereich, Thema und dem Bildschirm, den er zeigen soll, immer nur eine Frage auf einmal. Übernimm das Aussehen der App aus ihrem Code: Farben, Schrift, Abstände und Bausteine. Alles steht in dieser einen Datei, ohne Build und ohne Netz.\n\nNenne zum Schluss den Pfad der Datei.'
    }
  },
  en: {
    'idee-zu-feature': {
      prompt:
        'I have an idea that we will work out together first. Read CLAUDE.md and docs/agents/issue-tracker.md first.\n\nAsk me about the goal, users, scope, limits and open questions, one question at a time. Once the picture is clear, propose which area under .scratch/ the idea belongs to or whether it needs a new one, and which tickets come out of it. After I agree, create the feature, spec.md and tickets following docs/agents/issue-tracker.md.\n\nWait for my next message with the idea.' +
        planningTasks.en
    },
    'worktree-vorbereiten': {
      prompt:
        'Prepare this folder for work. Read CLAUDE.md first and, if it exists, docs/agents/.\n\nInstall the dependencies and check that the build and the tests run, with the commands the project provides for it. Report briefly what you did and what did not work.\n\nDo not implement anything after that; wait for my instructions.'
    },
    'grilling-ohne-ticket': {
      prompt:
        '/grilling {{file}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. There is no ticket yet: first ask me what it is about.\n\nAsk me one question at a time. At the end, sum up the decisions and open questions and propose where to record them.' +
        planningTasks.en
    },
    'recherche-ohne-ticket': {
      prompt:
        '/research {{file}}\n\nRead CLAUDE.md and docs/agents/issue-tracker.md first. There is no ticket yet: first ask me for the question unless it is already clear.\n\nAnswer it using primary sources. Record findings and open points and propose where they belong.'
    },
    clickdummy: {
      prompt:
        'Build a clickdummy: a clickable HTML file at .scratch/<area>/prototype/<topic>/clickdummy.html. Read CLAUDE.md first and, if it exists, docs/agents/.\n\nFirst ask me for the area, the topic and the screen it should show, one question at a time. Take the look of the app from its code: colours, font, spacing and components. Everything is in this one file, without a build and without the network.\n\nAt the end, name the path of the file.'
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

/** Die ID der Vorlage „Clickdummy“, die „Prototyp erstellen“ im Studio vorwählt (design-studio/08). */
export const CLICKDUMMY_TEMPLATE_ID = 'clickdummy' satisfies (typeof builtinTemplateIds)[number]

/** Ihr eingebauter Text; gilt auch, solange die Workflow-Konfiguration noch nicht gelesen ist. */
export const clickdummyPrompt = (language: Language): string => free[language].clickdummy.prompt

/**
 * Die Teile, die beide Vorlagen des Autopiloten teilen, je Sprache. Der
 * Auftrag steht vorn (`{{auftrag}}`: umsetzen oder, beim Bug, nachstellen,
 * roter Test, beheben; Q25), danach der Weg in sechs Schritten.
 */
interface AutoParts {
  /** Referenzen und Auftrag nach Phase und Typ, mit Abhaken und dem Weg in die Prüfspalte. */
  task: string
  /** Feste Antworten statt Rückfragen (spec.md, Q5 und Q6). */
  unattended: string
  /** Die Schritte: planen, bauen mit schnellen Prüfungen, volle Prüfungen, Review, verbessern, abschließen. */
  steps: string[]
  /** Roter Check: Das Ticket bleibt, die Ausgabe kommt unter „Comments“ (Q7). Gilt vor dem Ende aus `{{auftrag}}`. */
  red: string
  report: string
}

const autoParts: Record<Language, AutoParts> = {
  de: {
    task: '{{referenzen}}{{auftrag}}',
    unattended:
      'Du arbeitest ohne mich: Der Autopilot hat dich in einem eigenen Worktree gestartet, den Minimap schon angelegt hat. Arbeite im aktuellen Ordner, lege keinen weiteren Worktree an und wechsle nicht den Branch. Statt zu fragen, gilt: Basis ist der aktuelle HEAD, das Ergebnis bleibt auf diesem Branch, kein Merge, kein Push. Frag nur bei echter Unklarheit.',
    steps: [
      'Prüfe vor dem parallelen Bauen und vor den vollen Prüfungen freien Speicher und Kerne des Rechners und was andere Sessions schon laufen lassen, und lass nur so viele Subagents und schwere Läufe nebeneinander laufen, wie sie erlauben; ist es knapp, nimm weniger Subagents und führe die schweren Prüfungen nacheinander aus.',
      '',
      'Arbeite in dieser Folge:',
      '',
      '1. Lesen und planen: Lies CLAUDE.md, docs/agents/issue-tracker.md, GLOSSARY.md (falls es sie gibt), das Ticket und {{spezifikation}}. Teile die Arbeit in unabhängige Teile.',
      '2. Bauen: Lass Subagents parallel an Teilen arbeiten, die verschiedene Dateien berühren, test-first. Prüfe dabei nur schnell: Typecheck, Lint und die Tests der berührten Dateien; nie die vollen Prüfungen, E2E oder Coverage.',
      '3. Prüfen: Führe danach einmal die vollen Prüfungen aus, die CLAUDE.md nennt, und behebe, was rot ist.',
      '4. Review: Lass frische Reviewer-Subagents parallel prüfen, einen gegen die Abnahmekriterien, einen gegen die Standards des Projekts, mit Befunden nach Schwere. Behebe die schweren.',
      '5. Verbessern: Vereinfache, entferne Doppeltes und toten Code. Bei Oberfläche vergleiche mit dem Design oder Clickdummy, den Ticket oder Spezifikation nennen.',
      '6. Abschließen: Führe die vollen Prüfungen erneut aus. Sind sie grün, schließe ab, wie der Auftrag oben sagt.'
    ],
    red: `Ist eine Prüfung am Ende rot, stelle das Ticket nicht weiter: Lass stage, wie es ist, und schreib unter „Comments“ ins Ticket eine Zeile, die mit \`${CHECK_RED_LINE}\` beginnt, darunter die Ausgabe der Prüfung.`,
    report: 'Berichte über Ergebnis, Prüfungen und offene Entscheidungen. Ergänze Abweichungen unter „Comments“.'
  },
  en: {
    task: '{{references}}{{task}}',
    unattended:
      'You are working without me: the Autopilot started you in a worktree of your own that Minimap already created. Work in the current folder; do not create another worktree and do not switch branches. Instead of asking, these answers apply: the base is the current HEAD, the result stays on this branch, no merge, no push. Ask only on real ambiguity.',
    steps: [
      "Before building in parallel and before the full checks, check the machine's free memory and cores and what other sessions already run, and run only as many subagents and heavy runs side by side as they allow; when resources are short, use fewer subagents and run the heavy checks one after another.",
      '',
      'Work in this order:',
      '',
      '1. Read and plan: read CLAUDE.md, docs/agents/issue-tracker.md, GLOSSARY.md (if it exists), the ticket and {{spec}}. Cut the work into independent parts.',
      '2. Build: let subagents work in parallel on parts that touch different files, test-first. Meanwhile run only the fast checks: typecheck, lint and the tests of the touched files; never the full checks, E2E or coverage.',
      '3. Check: then run the full checks that CLAUDE.md names, once, and fix what is red.',
      '4. Review: let fresh reviewer subagents review in parallel, one against the acceptance criteria, one against the project standards, with findings ranked by severity. Fix the severe ones.',
      '5. Improve: simplify, remove duplication and dead code. For UI, compare with the design or clickdummy that the ticket or spec names.',
      '6. Finish: run the full checks again. If they are green, finish as the task above says.'
    ],
    red: `If a check is red at the end, do not move the ticket on: leave stage as it is and write under "Comments" in the ticket a line starting with \`${CHECK_RED_LINE}\` (exactly these words), followed by the output of the check.`,
    report: 'Report the result, the checks you ran and open decisions. Add deviations under "Comments".'
  }
}

/**
 * Die erste Zeile je Vorlage und Sprache: die Datei. Was beim Bug zuerst kommt
 * (nachstellen, roter Test, dann beheben; Q25), sagt der Auftrag darunter
 * (`{{auftrag}}` für den Typ `bug`, `prompt.ts`), ebenso das Umsetzen beim Typ `task`.
 */
const autoOpenings: Record<Language, Record<AutoId, string>> = {
  de: {
    'automatisch-umsetzen': 'Setze {{datei}} test-first um.',
    'bug-automatisch-beheben': 'Behebe den Bug in {{datei}}.'
  },
  en: {
    'automatisch-umsetzen': 'Implement {{file}} test-first.',
    'bug-automatisch-beheben': 'Fix the bug in {{file}}.'
  }
}

/** Der Text einer Vorlage des Autopiloten. `{{auftrag}}` bringt Abhaken und den Weg in die Prüfspalte mit (`prompt.ts`). */
function autoWords(language: Language, id: AutoId): Words {
  const parts = autoParts[language]
  return {
    prompt: [
      autoOpenings[language][id],
      parts.task,
      parts.unattended,
      parts.steps.join('\n'),
      parts.red,
      parts.report,
      messagesFor(language).workflow.delivery.explainChanges
    ].join('\n\n')
  }
}

/** Die Einstiege der drei Vorgaben, die `prompt`, `featurePrompt` und `boardPrompt` übernehmen. */
const adoptingEntries = {
  'ticket-bearbeiten': ['ticket', 'new-ticket'],
  'feature-klaeren': ['new-feature'],
  'feature-testen': ['feature-session']
} satisfies Record<string, TemplateEntry[]>

/**
 * Sind `prompt`, `featurePrompt` und `boardPrompt` der Konfiguration noch
 * Quelle (`adoptPrompts`) und gehören sie in `workflow.json`? Ja, solange
 * keine Datei-Vorlage einen Einstieg der drei übernehmenden Vorgaben anbietet;
 * dort gelten sie noch. Eine Datei nur für andere Einstiege (`session`,
 * `auto-ticket` …) ändert daran nichts (always-on-agents/05).
 */
export function adoptsConfigPrompts(files: readonly Pick<SessionTemplate, 'entries'>[]): boolean {
  const adopting: readonly TemplateEntry[] = Object.values(adoptingEntries).flat()
  return !files.some(({ entries }) => entries.some((entry) => adopting.includes(entry)))
}

/** Ein Text der Konfiguration, wenn dort einer steht, sonst die Vorgabe der Sprache. */
const configured = (value: string | undefined, fallback: string): string => (value && value.trim() ? value : fallback)

/**
 * Der eingebaute Satz in der Sprache der App (zwanzig Vorlagen, Herkunft
 * `builtin`, feste IDs, in der Folge von `builtinTemplateIds`).
 *
 * `source` ist die Workflow-Konfiguration: Aus ihr kommen die Spalte
 * „Nachprüfen“ (Ziel von „Umsetzen“, fehlt sie, bleibt `target` weg) und,
 * wenn `adoptPrompts` gilt, die Texte von „Ticket bearbeiten“, „Feature
 * klären“ und „Feature testen“ (`prompt`, `featurePrompt`, `boardPrompt`).
 * Mit `adoptPrompts: false` gelten dafür die Vorgaben der Sprache; so
 * verfährt die App, sobald eine Datei-Vorlage einen dieser Einstiege anbietet
 * (`adoptsConfigPrompts`): Die alten Schlüssel sind dann keine Quelle mehr.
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
    make(
      'umsetzen',
      { prompt: own.umsetzen.prompt + '\n\n' + messagesFor(language).workflow.delivery.explainChanges },
      ['ticket', 'new-ticket'],
      [],
      review?.id
    ),
    make('review', own.review, ['ticket']),
    make('nacharbeit', { prompt: messagesFor(language).workflow.delivery.reworkPrompt(review?.id ?? '') }, ['ticket']),
    make('bug-diagnose', own['bug-diagnose'], ['bug-ticket', 'new-bug'], ['bug-ticket', 'new-bug']),
    make('recherche', own.recherche, ['ticket', 'new-feature']),
    make(
      'ticket-bearbeiten',
      { prompt: adoptPrompts ? configured(source.prompt, defaultPrompts[language]) : defaultPrompts[language] },
      [...adoptingEntries['ticket-bearbeiten']],
      ['ticket', 'new-ticket']
    ),
    make(
      'feature-klaeren',
      {
        prompt: adoptPrompts
          ? configured(source.featurePrompt, defaultFeaturePrompts[language])
          : defaultFeaturePrompts[language]
      },
      [...adoptingEntries['feature-klaeren']],
      ['new-feature']
    ),
    make(
      'feature-testen',
      {
        prompt: adoptPrompts
          ? configured(source.boardPrompt, defaultBoardPrompts[language])
          : defaultBoardPrompts[language]
      },
      [...adoptingEntries['feature-testen']]
    ),
    make('neue-session-epic', epicWords[language], ['epic-session'], ['epic-session']),
    // Session ohne Feature: keine ist Standard, der Hauptknopf startet ohne Vorlage.
    make('idee-zu-feature', free[language]['idee-zu-feature'], ['session']),
    make('worktree-vorbereiten', free[language]['worktree-vorbereiten'], ['session']),
    make('grilling-ohne-ticket', free[language]['grilling-ohne-ticket'], ['session']),
    make('recherche-ohne-ticket', free[language]['recherche-ohne-ticket'], ['session']),
    // An einem Worktree (worktree-management/10): dort Standard.
    make('worktree-zusammenfuehren', merge[language], ['worktree'], ['worktree']),
    // Nur für „Prototyp erstellen“ im Studio (design-studio/08, Q8), dort Standard; nicht in den Auswahlen für `session`.
    make('clickdummy', free[language].clickdummy, ['prototype'], ['prototype']),
    // Autopilot: ohne target, der Start rückt das Ticket wie jeder Ticket-Start nach `sessionTarget`.
    make('automatisch-umsetzen', autoWords(language, 'automatisch-umsetzen'), ['auto-ticket'], ['auto-ticket']),
    make(
      'bug-automatisch-beheben',
      autoWords(language, 'bug-automatisch-beheben'),
      ['auto-bug-ticket'],
      ['auto-bug-ticket']
    ),
    // Knapp: wählbar an Ticket-Karten, nie Standard (session-templates/13).
    make('knapp', concise[language], ['ticket', 'bug-ticket'])
  ]
}
