/**
 * Die eingebauten Vorlagen der Einrichtung (app-rahmen/22), je Sprache der App.
 * Allgemein gehalten: abgeleitet aus `docs/agents/` von Minimap, aber ohne
 * dessen Bereiche und Regeln. Platzhalter: `{{project}}` (Name des Ordners)
 * und `{{tickets}}` (der gewählte Ticket-Ordner). Eine gleichnamige Datei im
 * Benutzerdatenordner (`setup-templates/<id>.md`) ersetzt die eingebaute.
 *
 * `version` steigt, sobald sich der Inhalt einer Vorlage ändert; eine spätere
 * Aktualisierung vergleicht damit (`templateVersion` in `setup.json`).
 */
import type { Language } from '../i18n'
import { SECTION_END, SECTION_START, type SetupTemplateId } from './model'

export interface BuiltinTemplate {
  version: number
  text: Record<Language, string>
}

const section = (de: string, en: string): Record<Language, string> => ({
  de: `${SECTION_START}\n${de}${SECTION_END}\n`,
  en: `${SECTION_START}\n${en}${SECTION_END}\n`
})

const sectionDe = `## Minimap

Anleitungen für Agenten in diesem Ordner stehen unter \`docs/agents/\`:

- \`docs/agents/issue-tracker.md\`: Tickets als Markdown-Dateien unter \`{{tickets}}/\`.
- \`docs/agents/triage-labels.md\`: die Status der Tickets.
- \`docs/agents/domain.md\`: Fachbegriffe in \`GLOSSARY.md\` und Entscheidungen in \`docs/adr/\`.
`

const sectionEn = `## Minimap

Instructions for agents in this folder live in \`docs/agents/\`:

- \`docs/agents/issue-tracker.md\`: tickets as markdown files under \`{{tickets}}/\`.
- \`docs/agents/triage-labels.md\`: the statuses of tickets.
- \`docs/agents/domain.md\`: domain terms in \`GLOSSARY.md\` and decisions in \`docs/adr/\`.
`

const agentsSection = section(sectionDe, sectionEn)

export const builtinTemplates: Record<SetupTemplateId, BuiltinTemplate> = {
  agents: {
    version: 1,
    text: {
      de: `# {{project}}

Hinweise für Agenten, die in diesem Ordner arbeiten. Ergänze hier, was jede Session wissen soll: Aufbau, Befehle zum Bauen und Prüfen, Regeln.

${agentsSection.de}`,
      en: `# {{project}}

Notes for agents working in this folder. Add what every session should know here: layout, commands to build and check, rules.

${agentsSection.en}`
    }
  },
  'agents-section': { version: 1, text: agentsSection },
  'claude-import': { version: 1, text: { de: '@AGENTS.md\n', en: '@AGENTS.md\n' } },
  glossary: {
    version: 1,
    text: {
      de: `# {{project}}: Glossar

Die Fachbegriffe dieses Projekts. Je Begriff: eine kurze Erklärung und die Wörter, die man stattdessen vermeiden soll. Agenten nehmen in Tickets, Code und Texten die Begriffe von hier.

<!-- Beispiel:
**Begriff**:
Was er bedeutet.
_Avoid_: Synonym, das nicht verwendet werden soll
-->
`,
      en: `# {{project}}: Glossary

The domain terms of this project. For each term: a short explanation and the words to avoid instead. Agents use the terms from here in tickets, code and text.

<!-- Example:
**Term**:
What it means.
_Avoid_: synonym that should not be used
-->
`
    }
  },
  'issue-tracker': {
    version: 1,
    text: {
      de: `# Ticket-Tracker: lokale Markdown-Dateien

Tickets und Specs dieses Projekts liegen als Markdown-Dateien unter \`{{tickets}}/\`.

## Aufbau

- \`{{tickets}}/\` ist in **Features** gegliedert, ein Ordner je Feature. Jedes Feature hat eine \`spec.md\`.
- Ein Ticket ist eine Datei \`{{tickets}}/<feature>/issues/<NN>-<slug>.md\`, nummeriert ab \`01\`, eine Datei je Ticket.
- Der Status steht als Zeile \`**Status:**\` oben im Ticket (siehe \`triage-labels.md\`).
- Kommentare und Verlauf stehen am Ende unter \`## Comments\`.

## Feature: \`spec.md\`

\`\`\`markdown
---
title: "Name des Features"
description: "Ein Satz: was das Feature tut."
---

# Name des Features

…die Spec…
\`\`\`

## Ticket: \`issues/<NN>-<slug>.md\`

\`\`\`markdown
# 07: Kurzer Titel

**What to build:** Ein oder zwei Sätze: was das Ticket liefert.

**Type:** task

**Blocked by:** 03, 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ein prüfbares Kriterium.

## Comments
\`\`\`

- \`**Type:**\` ist \`task\`, \`bug\`, \`research\`, \`prototype\`, \`grilling\` oder \`review\`.
- \`**Blocked by:**\` nennt Tickets desselben Features (\`03, 05\`) oder eines anderen mit Ordner (\`anderes-feature/04\`).
- Kriterien sind \`- [ ]\` / \`- [x]\` unter \`## Abnahmekriterien\`.

## Workflow-Board

Minimap zeigt die Tickets als Board. Spalten und Basisordner stehen in \`.minimap/workflow.json\`. Felder, die das Board in die Frontmatter eines Tickets schreibt (\`stage\`, \`references\`, \`sessions\`), bleiben beim Bearbeiten erhalten.

## Tickets abschließen

Wer ein Ticket umsetzt, hakt die erfüllten Kriterien ab (\`- [x]\`) und schiebt das Ticket in die Spalte zum Nachprüfen (\`stage\` in der Frontmatter), statt es zu schließen. Wer nachprüft, setzt \`**Status:** resolved\` oder schickt es mit einer Notiz unter \`## Comments\` zurück.
`,
      en: `# Issue tracker: local markdown files

Tickets and specs of this project live as markdown files under \`{{tickets}}/\`.

## Layout

- \`{{tickets}}/\` is grouped into **features**, one folder each. Every feature has a \`spec.md\`.
- A ticket is one file \`{{tickets}}/<feature>/issues/<NN>-<slug>.md\`, numbered from \`01\`, one file per ticket.
- The status is a \`**Status:**\` line near the top of the ticket (see \`triage-labels.md\`).
- Comments and history go at the end under \`## Comments\`.

## Feature: \`spec.md\`

\`\`\`markdown
---
title: "Name of the feature"
description: "One sentence: what the feature does."
---

# Name of the feature

…the spec…
\`\`\`

## Ticket: \`issues/<NN>-<slug>.md\`

\`\`\`markdown
# 07: Short title

**What to build:** One or two sentences: what the ticket delivers.

**Type:** task

**Blocked by:** 03, 05

**Status:** needs-triage

## Acceptance criteria

- [ ] A checkable criterion.

## Comments
\`\`\`

- \`**Type:**\` is \`task\`, \`bug\`, \`research\`, \`prototype\`, \`grilling\` or \`review\`.
- \`**Blocked by:**\` lists tickets of the same feature (\`03, 05\`) or of another one with its folder (\`other-feature/04\`).
- Criteria are \`- [ ]\` / \`- [x]\` items under \`## Acceptance criteria\`.

## Workflow board

Minimap shows the tickets as a board. Columns and the base folder are stored in \`.minimap/workflow.json\`. Fields the board writes into a ticket's frontmatter (\`stage\`, \`references\`, \`sessions\`) are kept when editing.

## Closing tickets

Whoever implements a ticket ticks the met criteria (\`- [x]\`) and moves the ticket to the review column (\`stage\` in the frontmatter) instead of closing it. The reviewer sets \`**Status:** resolved\` or sends it back with a note under \`## Comments\`.
`
    }
  },
  'triage-labels': {
    version: 1,
    text: {
      de: `# Triage-Status

Die Status eines Tickets in \`**Status:**\`:

| Status            | Bedeutung                                        |
| ----------------- | ------------------------------------------------ |
| \`needs-triage\`    | Muss noch eingeschätzt werden                    |
| \`needs-info\`      | Wartet auf fehlende Angaben                      |
| \`ready-for-agent\` | Vollständig beschrieben, ein Agent kann es bauen |
| \`ready-for-human\` | Braucht einen Menschen                           |
| \`wontfix\`         | Wird nicht umgesetzt                             |
| \`claimed\`         | Wird gerade bearbeitet                           |
| \`resolved\`        | Fertig                                           |

\`needs-triage\`- und \`needs-info\`-Tickets werden eingeschätzt, nicht gebaut. \`resolved\` ist der einzige Status für „fertig“.

Passe die Tabelle an, wenn das Projekt andere Wörter verwendet.
`,
      en: `# Triage statuses

The statuses of a ticket in \`**Status:**\`:

| Status            | Meaning                                       |
| ----------------- | --------------------------------------------- |
| \`needs-triage\`    | Needs to be evaluated                         |
| \`needs-info\`      | Waiting for missing information               |
| \`ready-for-agent\` | Fully specified, an agent can build it        |
| \`ready-for-human\` | Needs a human                                 |
| \`wontfix\`         | Will not be done                              |
| \`claimed\`         | Being worked on                               |
| \`resolved\`        | Done                                          |

\`needs-triage\` and \`needs-info\` tickets are triaged, not built. \`resolved\` is the only "done" status.

Edit the table if the project uses other words.
`
    }
  },
  domain: {
    version: 1,
    text: {
      de: `# Fachbegriffe und Entscheidungen

Wie Agenten die Fachsprache von {{project}} nutzen.

## Vor dem Erkunden lesen

- **\`GLOSSARY.md\`** im Ordner: die Begriffe des Projekts.
- **\`docs/adr/\`**: Entscheidungen (ADRs), die den Bereich betreffen, in dem gearbeitet wird.

Fehlt eine dieser Dateien, einfach weitermachen.

## Die Begriffe des Glossars verwenden

Wer ein Konzept des Projekts benennt (in einem Ticket, einem Vorschlag, einem Testnamen), nimmt das Wort aus \`GLOSSARY.md\`, nicht ein Synonym, das dort vermieden wird. Fehlt ein Begriff, ist das ein Hinweis auf eine Lücke im Glossar.

## Widersprüche zu ADRs nennen

Widerspricht ein Vorschlag einer bestehenden Entscheidung in \`docs/adr/\`, sag das ausdrücklich, statt sie still zu übergehen.
`,
      en: `# Domain terms and decisions

How agents use the domain language of {{project}}.

## Before exploring, read these

- **\`GLOSSARY.md\`** in the folder: the project's terms.
- **\`docs/adr/\`**: decisions (ADRs) that touch the area being worked on.

If any of these files don't exist, just carry on.

## Use the glossary's vocabulary

When naming a project concept (in a ticket, a proposal, a test name), use the word from \`GLOSSARY.md\`, not a synonym it avoids. A missing term is a sign of a gap in the glossary.

## Flag ADR conflicts

If a proposal contradicts an existing decision in \`docs/adr/\`, say so explicitly instead of silently overriding it.
`
    }
  }
}

/** Die Werte der Platzhalter. */
export interface SetupPlaceholders {
  project: string
  tickets: string
}

/** Setzt `{{project}}` und `{{tickets}}` ein; andere `{{…}}` bleiben stehen. */
export function fillPlaceholders(text: string, values: SetupPlaceholders): string {
  return text.replace(/\{\{(project|tickets)\}\}/g, (_match, name: keyof SetupPlaceholders) => values[name])
}

/** Der Name einer Benutzervorlage im Ordner `setup-templates/` des Benutzerdatenordners. */
export const userTemplateFile = (id: SetupTemplateId, language?: Language): string =>
  language ? `${id}.${language}.md` : `${id}.md`

/** Der Ordner der Benutzervorlagen im Benutzerdatenordner. Nicht `templates/`: dort liegen die Session-Vorlagen. */
export const USER_SETUP_TEMPLATES_FOLDER = 'setup-templates'
