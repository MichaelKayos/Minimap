---
description: "Wie Tickets in diesem Projekt funktionieren: Markdown-Dateien unter {{tickets}}/, Status, Prüfspalte und Abnahme. Nutze den Skill, wenn du ein Ticket liest, anlegst, umsetzt oder nachprüfst."
---

# Tickets in {{project}}

Tickets und Specs liegen als Markdown-Dateien unter `{{tickets}}/`. Die Regeln des Projekts stehen in [{{agentFile}}](../../../{{agentFile}}), die Formate in [docs/agents/issue-tracker.md](../../../docs/agents/issue-tracker.md) und die Status-Wörter in [docs/agents/triage-labels.md](../../../docs/agents/triage-labels.md). Lies sie, bevor du ein Ticket änderst; dieser Skill fasst nur den Ablauf zusammen, und bei einem Widerspruch gelten sie.

## Ablage

- Ein Ordner je Feature unter `{{tickets}}/`, darin `spec.md` mit `title` und `description` im Frontmatter.
- Ein Ticket je Datei: `{{tickets}}/<feature>/issues/<NN>-<slug>.md`, nummeriert ab `01`, mit der Überschrift `# NN: Titel`.
- Pläne unter `{{tickets}}/<feature>/specs/<plan>.md`.

## Status

- Die Zeile `**Status:**` oben im Ticket trägt den Stand; nur ihr erstes Wort zählt.
- Die Wörter: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, dazu `claimed`, `resolved` und `archived`.
- `resolved` ist der einzige Status für „fertig“, und nur der Nutzer setzt ihn für ein umgesetztes Ticket.
- Felder, die das Board im Frontmatter verwaltet (`stage`, `references`, `sessions` und die mit `_from`), bleiben, wie sie sind.

## Umsetzen

1. Lies das Ticket mit seinen Abnahmekriterien (`- [ ]` unter `## Abnahmekriterien`) und den Tickets aus `**Blocked by:**`.
2. Setze um und prüfe jedes Kriterium so, wie seine Zeile `Prüfung:` es nennt.
3. Hake jedes erfüllte und geprüfte Kriterium ab (`- [x]`) und schreibe darunter eine Zeile `  - Beleg: <art> · <text> · <commit>`. Lass jedes andere offen.
4. Sind alle abgehakt, schiebe das Ticket in die Prüfspalte: Setze `stage` im Frontmatter auf die ID der Spalte zum Nachprüfen aus `.minimap/workflow.json`. Der Status bleibt.
5. Sonst bleiben Status und Spalte, und unter `## Comments` steht, was fehlt und warum.

## Abnahme

- Eine Review prüft jedes abgehakte Kriterium an seinem Beleg und ändert weder Code noch Ticket.
- Ihr Urteil ist eine Zeile für `## Comments`: `- <JJJJ-MM-TT>, Review: abnehmen — <Begründung>` oder `- <JJJJ-MM-TT>, Review: zurückgeben — <Begründung>`.
- Nur der Nutzer nimmt ab und schließt das Ticket. Bis dahin bleibt es in der Prüfspalte.

## Neues Ticket

Lege es im Ordner `issues/` des passenden Features an, mit der nächsten freien Nummer und im Format aus `docs/agents/issue-tracker.md`. Es beginnt als `needs-triage`.
