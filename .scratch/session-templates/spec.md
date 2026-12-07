---
title: "Session Templates"
description: "As a user, I want to manage and maintain session templates. The idea is to choose from a predefined session template at the beginning of a new session."
---

# Session Templates

## Ziel

Heute hat jeder Einstieg eine einzige feste Vorlage (`prompt` für ein Ticket, `featurePrompt` für ein neues Feature, `boardPrompt` für eine Session im Feature vom Board aus, in `.scratch/workflow.json`). Session Templates sollen drei Probleme lösen:

- Für ein Feature braucht es verschiedene Arten von Sessions (z. B. Grilling, Recherche, Umsetzung, Review, Bug-Triage); eine einzige Vorlage passt nicht auf alle.
- Die passenden Skills (`/grilling`, `/tdd`, `/code-review` …) sollen nicht jedes Mal von Hand dazugeschrieben werden, sondern in der Vorlage stecken.
- Sessions derselben Art sollen gleich anfangen, damit die Ergebnisse wiederholbar sind und im Rahmen unseres Workflows bleiben.

## Nutzer

- **Team:** Ein gemeinsamer Satz Vorlagen liegt im Repository. Wer das Repo in Minimap öffnet, bekommt dieselben Vorlagen; Änderungen laufen über PRs.
- **Ich:** Dazu kommen eigene, private Vorlagen, die nur auf dem eigenen Rechner liegen.

## Umfang

- Vorlagen ersetzen die festen Einstiege: Session aus einer Ticket-Karte (`prompt`), „Neues Feature“ (`featurePrompt`), „Neue Session“ im Feature vom Board aus (`boardPrompt`), „Neues Ticket“ und „Neuer Bug“. „Neuer Bug“ ist ein eigener Einstieg, damit ein neuer Bug gleich mit einer Bug-Vorlage (z. B. Bug-Diagnose) startet.
- Eine Karte vom Typ `bug` ist ebenfalls ein eigener Einstieg („Bug-Ticket“): Sie bietet nur Vorlagen an, die für Bug-Tickets freigegeben sind. Alle anderen Ticket-Typen nutzen den Einstieg „Ticket“.
- An jedem dieser Einstiege gibt es eine Auswahl der Vorlagen.

## Aufbau einer Vorlage

- **Name und kurze Beschreibung**, die in der Auswahl stehen.
- **Prompt-Text** mit den bekannten Platzhaltern (`{{file}}`, `{{spec}}`, `{{task}}` …). Skills stehen direkt im Text (z. B. `/grilling …`); es gibt keine eigene Skill-Liste.
- **Einstiege**, an denen die Vorlage angeboten wird: Ticket, Bug-Ticket, Feature, Session im Feature, Neues Ticket, Neuer Bug.
- **Zielspalte**: in welche Spalte ein Ticket beim Start wandert (ersetzt pro Vorlage das globale `sessionTarget`).

Nicht in einer Vorlage: Session-Einstellungen (Modell, Berechtigungsmodus, Worktree) und ein allgemeiner Filter nach Ticket-Typ; nur Bugs sind über den Einstieg „Bug-Ticket“ getrennt.

## Auswahl beim Start

- Split-Button: Ein einfacher Klick startet die Standard-Vorlage des Einstiegs sofort. Der Knopf ist mit dem Namen der Standard-Vorlage beschriftet (z. B. „▶ Ticket bearbeiten“, „▶ Neue Session“, in Dialogen „▶ Anlegen + Bug-Diagnose“), ohne zusätzlichen Text, damit er nicht breiter wird.
- Der Pfeil daneben öffnet einen Dialog mit der Liste der Vorlagen für diesen Einstieg und einer Vorschau des fertigen Prompts (Platzhalter bereits eingesetzt). Der Text lässt sich für diese eine Session anpassen, dann wird gestartet.
- Je Einstieg ist eine Vorlage als Standard markiert.
- Öffnet sich die Auswahl aus einem anderen Dialog (z. B. „Neues Ticket“), liegt sie darüber; Abbrechen oder Escape führt zurück in diesen Dialog.

## Ablage und Pflege

- Jede Vorlage ist eine eigene Markdown-Datei unter `.minimap/templates/<name>.md` im geöffneten Ordner: Felder (Name, Beschreibung, Einstiege, Zielspalte, Standard) in der Frontmatter, der Prompt als Text darunter. So lassen sich Vorlagen im PR prüfen.
- Bearbeitet werden sie im Dialog „Workflow konfigurieren“ auf einem neuen Reiter „Vorlagen“, der die Dateien schreibt. Von Hand bearbeitete Dateien liest Minimap ebenso.
- Eigene, lokale Vorlagen liegen nur auf dem eigenen Rechner. In der Auswahl tragen Vorlagen die Kennzeichnung „Repo“ oder „Lokal“; hat eine lokale Vorlage denselben Namen wie eine aus dem Repo, gilt für mich die lokale.

## Migration und Startvorlagen

- Beim ersten Start werden `prompt`, `featurePrompt` und `boardPrompt` aus der Workflow-Konfiguration zu drei Vorlagen: „Ticket bearbeiten“ und „Feature klären“ (jeweils Standard für ihren Einstieg) und „Feature testen“ (aus `boardPrompt`, kein Standard). Danach liest Minimap die alten Schlüssel nicht mehr.
- Ist `.minimap/templates/` leer, bietet Minimap sechs Startvorlagen an: Neue Session (schlichte Session im Kontext des Features, wartet auf den Auftrag; Standard für „Session im Feature“), Grilling (`/grilling`), Umsetzen (`/tdd`, Zielspalte Nachprüfen), Review (`/code-review`), Bug-Diagnose (`/diagnosing-bugs`, Standard für „Bug-Ticket“ und „Neuer Bug“), Recherche (`/research`).
- Die geteilte Workflow-Konfiguration zieht ebenfalls um: von `.scratch/workflow.json` nach `.minimap/workflow.json`. Der Ordner `.minimap/` sammelt damit alles, was Minimap im Repo konfiguriert. Minimap liest danach nur noch `.minimap/workflow.json`; in diesem Repo wird die Datei einmal von Hand verschoben, eine automatische Übernahme gibt es nicht.

## Prototyp

Der Klick-Dummy (Ticket 01) ist eine eigenständige HTML-Seite unter `prototype/session-templates/`, im Stil des Boards und mit Beispieldaten: Ticket-Karte mit Split-Button, Auswahldialog mit Vorschau und Reiter „Vorlagen“. Er dient nur dazu, den Ablauf zu klären, und wird nicht weiterverwendet: [prototype/session-templates/index.html](prototype/session-templates/index.html).

## Offene Fragen

- Wo genau liegen lokale Vorlagen? Vorschlag: im Benutzerdatenordner von Minimap, neben der lokalen Workflow-Konfiguration, im selben Dateiformat.

## Tickets

[issues/](issues/)
