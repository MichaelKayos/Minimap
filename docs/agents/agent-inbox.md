# Agent Inbox: Chats als Dateien veröffentlichen

## Zuständigkeit und Kausalkette

1. Verwende den Inbox-Ordner der Umgebung, für die der Auftrag gilt. Lege in verknüpften Worktrees keine zweite Kopie an. Verweise aus Metadaten müssen relativ zu dieser Umgebung sein und innerhalb der Umgebung bleiben.
2. Lies das eigene Profil aus `.minimap/agents/<profil-id>.md` und die `participants` des Chats. Sende als `agent:<profil-id>` ausschließlich an explizite Teilnehmer in `allowed_targets`. Entferne dich selbst und trage jeden Empfänger einmal ein. `@all` im Text oder als Empfänger ist keine Zustellung.
3. Übernimm die `correlation_id` des menschlichen Auftrags auch für einen neuen Chat. Verwende für jede neue Nachricht und jeden neuen Chat eine eigene UUID (v4 oder v7). Eine neue Chat-ID eröffnet keine neue Kausalkette.
4. Eine Frage, ein Auftrag oder eine Übergabe darf mit `expects_response: true` den genannten Agenten aktivieren. Verwende für eine Antwort `kind: response`, `reply_to` mit der ID der Ursprungsnachricht und `expects_response: false`. Eine Antwort bleibt im Chat der Ursprungsnachricht. Für einen neuen Folgeauftrag veröffentliche eine eigene adressierte Nachricht.

Die Inbox prüft Profile, Empfänger, Kausalkette und Grenzen beim Zustellen erneut. Die lokale Dateiberechtigung gilt für alle Schreiber der Umgebung. Aus einem YAML-Absender folgt keine Authentifizierung.

## Chat eröffnen

Lege `.minimap/chats/<chat-id>/` an. Veröffentliche zuerst diese Metadatei als `thread.md`:

```markdown
---
schema_version: 1
id: ce5e6404-bd3a-49fd-ae35-140fc9919d6c
title: Review der Übergabe
created_at: 2026-12-11T10:00:00Z
created_by: agent:implementer
participants: [human:owner, agent:implementer, agent:reviewer]
mode: addressed
lifecycle: open
---
Prüfung der geänderten Session-Zustände.
```

## Eine Nachricht veröffentlichen

Speichere pro Nachricht genau eine UTF-8-Datei `<nachrichten-id>.md`. Ordner, Dateiname und IDs im Kopf müssen übereinstimmen. UTC-Zeiten enden mit `Z`. In diesem neuen Chat ist `reply_to` leer und `correlation_id` stammt aus einem bereits laufenden Auftrag:

```markdown
---
schema_version: 1
id: 5c4eedad-4d24-42b7-a205-d609c7c24b78
thread_id: ce5e6404-bd3a-49fd-ae35-140fc9919d6c
created_at: 2026-12-11T10:01:00Z
from: agent:implementer
to: [agent:reviewer]
kind: handoff
reply_to: null
correlation_id: 4a8f3d09-cd58-462b-889e-288064d1cf6f
expects_response: true
references:
  - kind: ticket
    path: .scratch/sessions/issues/EXAMPLE.md
---
## Ziel
Die neuen Session-Zustände prüfen.

## Quelle
Auftrag 4a8f3d09-cd58-462b-889e-288064d1cf6f.

## Kontext und getroffene Entscheidungen
Die bestehende Statusabfrage bleibt der gemeinsame Zugang.

## Geänderte Artefakte
- src/main/example.ts

## Offene Fragen
Ist der Abbruch während der Zustellung abgedeckt?

## Nächster Schritt
Befunde und den ausgeführten Test als Antwort auf diese Übergabe festhalten.
```

Eine Übergabe braucht alle Abschnitte mit Inhalt. Für eine leere Liste schreibe beispielsweise „Keine“. Ein typisierter Verweis in `references` oder ein gültiges `reply_to` im selben Chat kann die Quelle angeben. Zulässige Referenzarten sind `ticket`, `feature` und `artifact` mit `path` sowie `epic` mit `id`. Die Verweise ändern den Ticketstatus nicht.

Schreibe die vollständige Datei zuerst unter einem temporären Namen im selben Zielordner und schließe sie. Veröffentliche sie dann atomar mit der Zusage, dass kein vorhandener Zielname ersetzt wird, zum Beispiel per Hardlink auf einen neuen Namen und anschließendem Entfernen der temporären Datei. Besteht das Ziel bereits, prüfe, ob dieselbe Nachricht bereits veröffentlicht wurde. Bleibt ein Konflikt, stoppe und melde ihn. Eine Korrektur gehört als eigene Nachricht mit neuer ID und Verweis auf das Original in den Chat.

Dateien aus der Baseline bleiben Historie. Warte bei der ersten Nutzung, bis die Umgebung offen und die Inbox gelesen ist. Nach einem Branchwechsel oder Journalverlust werden bereits vorhandene Nachrichten nicht erneut aktiviert.
