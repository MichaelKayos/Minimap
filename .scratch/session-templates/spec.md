---
title: "Session Templates"
description: "As a user, I want to manage and maintain session templates. The idea is to choose from a predefined session template at the beginning of a new session."
epic: "agent-harness"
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
- **Session ohne Feature** (Einstieg `session`, ergänzt 2026-12-07): Auch „Neue Session“ im Session-Raster bekommt Vorlagen, für Arbeit ohne Feature, etwa einen Worktree vorbereiten oder eine Idee ausarbeiten und daraus erst Feature und Tickets anlegen. Der Knopf wird ein Split-Button wie im Board: Der Hauptknopf öffnet wie heute den Dialog „Neue Session“ (leerer Prompt), der Pfeil öffnet die Vorlagenauswahl; die gewählte Vorlage füllt den Prompt im Dialog „Neue Session“ vor, wo Ordner, Worktree und Modell wie gewohnt wählbar bleiben. Ohne Feature gibt es keine Feature-Platzhalter; Vorlagen für diesen Einstieg nutzen keine.
- **Session mit Datei aus dem Explorer** (ergänzt 2026-12-07): Das Kontextmenü einer Datei im Explorer bekommt den Eintrag „Neue Session mit Datei…“. Er öffnet immer die Vorlagenauswahl mit den Vorlagen des Einstiegs `session` und zusätzlich „Keine Vorlage“; danach öffnet sich der Dialog „Neue Session“ mit vorgefülltem Prompt. Die Datei hängt als `@pfad` am Anfang des Prompts, oder dort, wo die Vorlage `{{datei}}`/`{{file}}` verwendet. Sind im Explorer mehrere Dateien markiert und gehört die angeklickte dazu, kommen alle markierten Dateien als Erwähnungen (`@a @b …`) in den Prompt, an dieselbe Stelle (entschieden 2026-12-07).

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
- **Optionen sichtbar statt versteckt** (entschieden 2026-12-07): Im Auswahldialog ist der Start-Knopf geteilt in „Starten“ und „Mit Optionen…“. „Mit Optionen…“ öffnet den Dialog „Neue Session“ mit dem gewählten Prompt und, bei Tickets, dem Ticket-Block (Spalte beim Start, Hinweis auf verknüpfte Sessions); Ordner, Worktree und Modell sind dort wählbar. Keine Tastenkombinationen als einziger Weg zu einer Funktion. Zusätzlich für geübte Nutzer: Alt+Klick auf einen Start-Knopf öffnet direkt den Dialog „Neue Session“ mit der Standard-Vorlage (wie im Session-Raster); der Tooltip des Knopfs nennt das.
- **Läuft schon:** Hat das Ticket schon eine laufende Session, fragt ein Klick auf den Start-Knopf zuerst: „Zur Session wechseln“ oder „Trotzdem neue starten“.
- Öffnet sich die Auswahl aus einem anderen Dialog (z. B. „Neues Ticket“), liegt sie darüber; Abbrechen oder Escape führt zurück in diesen Dialog.

## Ablage und Pflege

- Jede Vorlage ist eine eigene Markdown-Datei unter `.minimap/templates/<name>.md` im geöffneten Ordner: Felder (Name, Beschreibung, Einstiege, Zielspalte, Standard) in der Frontmatter, der Prompt als Text darunter. So lassen sich Vorlagen im PR prüfen.
- Bearbeitet werden sie im Dialog „Workflow konfigurieren“ auf einem neuen Reiter „Vorlagen“, der die Dateien schreibt. Von Hand bearbeitete Dateien liest Minimap ebenso.
- Eigene, lokale Vorlagen liegen nur auf dem eigenen Rechner: im Benutzerdatenordner von Minimap unter `templates/`, neben der lokalen Workflow-Konfiguration, im selben Dateiformat wie die Repo-Vorlagen. In der Auswahl tragen Vorlagen die Kennzeichnung „Repo“ oder „Lokal“; hat eine lokale Vorlage denselben Namen wie eine aus dem Repo, gilt für mich die lokale.

## Migration und Startvorlagen

- Beim ersten Start werden `prompt`, `featurePrompt` und `boardPrompt` aus der Workflow-Konfiguration zu drei Vorlagen: „Ticket bearbeiten“ und „Feature klären“ (jeweils Standard für ihren Einstieg) und „Feature testen“ (aus `boardPrompt`, kein Standard). Danach liest Minimap die alten Schlüssel nicht mehr.
- Ist `.minimap/templates/` leer, bietet Minimap sechs Startvorlagen an: Neue Session (schlichte Session im Kontext des Features, wartet auf den Auftrag; Standard für „Session im Feature“), Grilling (`/grilling`), Umsetzen (`/tdd`, Zielspalte Nachprüfen), Review (`/code-review`), Bug-Diagnose (`/diagnosing-bugs`, Standard für „Bug-Ticket“ und „Neuer Bug“), Recherche (`/research`).
- Die geteilte Workflow-Konfiguration zieht ebenfalls um: von `.scratch/workflow.json` nach `.minimap/workflow.json`. Der Ordner `.minimap/` sammelt damit alles, was Minimap im Repo konfiguriert. Minimap liest danach nur noch `.minimap/workflow.json`; in diesem Repo wird die Datei einmal von Hand verschoben, eine automatische Übernahme gibt es nicht.

## Festlegungen für die Umsetzung

Entschieden beim Start der Umsetzung (2026-12-07), damit Tickets 02–06 einheitlich bauen:

- **Einstiege (IDs):** `ticket` (Ticket-Karte, alle Typen außer `bug`), `bug-ticket` (Karte vom Typ `bug`), `new-ticket`, `new-bug`, `new-feature`, `feature-session` (Knopf „Neue Session“ im Board), `epic-session` (Menü der Epic-Karte, „Neue Session in diesem Epic“, workflow-board/57), `session` (Knopf „Neue Session“ im Session-Raster, ohne Feature).
- **Dateiformat:** `<id>.md`, die ID ist der Dateiname (Kleinbuchstaben, Ziffern, `-`). Frontmatter mit `name`, `description`, `entries` (Liste der Einstiegs-IDs), `default` (Liste der Einstiege, für die sie Standard ist) und optional `target`; darunter der Prompt. `target` fehlt: die Spalte aus `sessionTarget` der Workflow-Konfiguration; `target: ""`: das Ticket bleibt stehen; sonst eine Spalten-ID. Unbekannte Spalten zählen wie ein fehlendes `target`.
- **Platzhalter:** dieselben wie heute, je Einstieg wie in `prompt.ts` (`{{file}}`, `{{spec}}`, `{{references}}`, `{{task}}` für Tickets; `{{name}}`, `{{folder}}`, `{{spec}}`, `{{description}}`, `{{ticket}}` für Features), deutsch und englisch. `{{task}}` bleibt der Auftrag nach Phase und Typ.
- **`sessionTarget` bleibt** in der Workflow-Konfiguration: Es legt weiter die Bau-Spalte und die Spalten zum Nachprüfen fest. Die Zielspalte einer Vorlage ersetzt nur, wohin das Ticket beim Start wandert.
- **Gleicher Name:** Lokal und Repo gelten als gleich, wenn die ID (Dateiname) gleich ist; die lokale gilt.
- **Standard:** Je Einstieg gilt die Vorlage mit `default` für diesen Einstieg; tragen ihn mehrere, gewinnt die lokale, dann die erste nach ID. Trägt ihn keine, gilt die erste angebotene nach ID. „Zum Standard machen“ nimmt die Markierung bei den anderen Vorlagen derselben Herkunft weg.
- **Kein Einstieg bleibt leer:** Bietet keine Datei-Vorlage einen Einstieg an, gilt die eingebaute Vorgabe dafür (siehe unten).
- **Vorgaben statt stiller Migration:** Gibt es weder Repo- noch lokale Vorlagen, nutzt Minimap einen eingebauten Satz (Herkunft „Vorgabe“), in der Sprache der App: die sechs Startvorlagen und „Ticket bearbeiten“, „Feature klären“, „Feature testen“. Die drei letzten übernehmen den Text aus `prompt`, `featurePrompt` und `boardPrompt` der Workflow-Konfiguration, falls dort einer steht. Der Reiter „Vorlagen“ bietet an, diesen Satz als Dateien anzulegen (ins Repo oder lokal). Ab dann liest Minimap die alten Schlüssel nicht mehr und schreibt sie nicht mehr in `workflow.json`.
- **Alte Prompts als Quelle** (ergänzt 2026-12-10, entschieden in always-on-agents/05): Präzisiert „Ab dann“ oben. `prompt`, `featurePrompt` und `boardPrompt` bleiben Quelle der drei Vorgaben und bleiben in `workflow.json`, solange keine Datei-Vorlage (Repo oder lokal) einen der Einstiege `ticket`, `new-ticket`, `new-feature` oder `feature-session` anbietet. Entschieden wird für alle drei zusammen, nicht je Prompt: Bietet eine Datei einen dieser Einstiege an, sind alle drei keine Quelle mehr. Dateien nur für andere Einstiege (`epic-session`, `session`, `worktree`, `auto-ticket`, `auto-bug-ticket`) ändern daran nichts. Im Code `adoptsConfigPrompts`.
- **Vorgaben für `session`:** Idee zu Feature (Idee mit mir ausarbeiten, dann Bereich/Feature mit `spec.md` und Tickets unter `.scratch/` nach `docs/agents/issue-tracker.md` anlegen), Worktree vorbereiten (Abhängigkeiten installieren, Build prüfen, dann auf den Auftrag warten), dazu Recherche und Grilling ohne Ticket. Keine davon ist Standard: Der Hauptknopf startet ohne Vorlage.
- **Erste eigene Vorlage** (ergänzt 2026-12-07): Gibt es noch keine Datei-Vorlagen und wird die erste gespeichert, fragt Minimap, ob die eingebauten Vorgaben gleich mit als Dateien angelegt werden sollen (am selben Ort, Repo oder Lokal), damit an keinem Einstieg Vorlagen verschwinden. Ohne Zustimmung bleibt es bei der Regel oben: Vorgaben gelten nur an Einstiegen ohne Datei-Vorlage.
- **Skills im Prompt:** Der Prompt geht wie heute als erste Nachricht an `claude`. Geprüft am 2026-12-07 mit Claude Code 2.1.337 unter Windows, gestartet wie von Minimap (`claude --bg … -- "<Prompt>"`):
  - Beginnt der Prompt mit `/skill`, lädt `claude` den Skill. Der ganze Rest des Prompts, auch die Zeilen danach, wird zu seinen Argumenten (`$ARGUMENTS`).
  - Ein Kurzname findet auch einen Skill aus einem Plugin: `/grilling` lud `mattpocock-skills:grilling`.
  - Ist der Skill nicht installiert, meldet `claude` „Unknown command“ und schickt nichts an das Modell. Die Session wartet dann leer, und der Text der Vorlage ist verloren.
  - Nicht geprüft: macOS und Linux; ein Skill mitten im Text statt am Anfang.

## Prototyp

Der Klick-Dummy (Ticket 01) ist eine eigenständige HTML-Seite unter `prototype/session-templates/`, im Stil des Boards und mit Beispieldaten: Ticket-Karte mit Split-Button, Auswahldialog mit Vorschau und Reiter „Vorlagen“. Er dient nur dazu, den Ablauf zu klären, und wird nicht weiterverwendet: [prototype/session-templates/index.html](prototype/session-templates/index.html).

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Vorlagen pflegen** (G13): Vorschau des Prompts und die Kennzeichnung „Repo“ oder „Lokal“ gibt es schon (oben). Neu vorgeschlagen: eine Version je Vorlage und je Rolle Pflichtkontext und erwartetes Ergebnis. Keine zweite Template-Engine daneben.
- **Umsetzer und Prüfer** (G07): Die Startvorlagen „Umsetzen“ und „Review“ gibt es schon. Vorgeschlagen: Der Prüfer liest Auftrag, Diff und Tests, und eine Review aus derselben Session wie die Umsetzung gilt nicht als unabhängig. Siehe [Verified Delivery](../verified-delivery/spec.md).
- **Version im Kontext** (G11): Die Version der Vorlage gehört ins Kontextmanifest einer Session ([Agent and Session Organization](../agent-and-session-organization/spec.md)).

## Tickets

[issues/](issues/)
