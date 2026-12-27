# Agent Inbox: Chats als Dateien veröffentlichen

## Versionen und Prüfmuster

Die folgenden Beispiele beschreiben V1. Für V2 liegen [Agentenprofil, Unterhaltung, Nachricht, Publikationsbeleg und Ergebnis](../../fixtures/agent-inbox/v2/) mit je einem JSON-Schema vor. Die Schemas der Markdown-Dateien gelten für den YAML-Kopf. Der Lesepfad prüft zusätzlich Nachrichtentext, UTF-8-Größe, Pfade, Dateizuordnung und Eindeutigkeit. Eine unbekannte Version darf auch beim Bearbeiten eines Profils nicht überschrieben werden. Ein externes Postfach löst keinen lokalen Providerstart aus.

Maßgeblich sind die [Valibot-Definitionen](../../src/shared/agent-inbox/protocol.ts). Nach einer Änderung den [Vertragstest](../../tests/unit/main/agent-inbox/protocol.test.ts) einmal mit der Umgebungsvariable `INBOX_SCHEMAS=1` und danach ohne die Variable ausführen. Er vergleicht jedes eingecheckte Schema mit der generierten Fassung. Der fachliche Lesetest bleibt erforderlich, weil JSON Schema beispielsweise die Prüfung auf ein Ziel außerhalb des Projektordners nicht ausdrücken kann.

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

## Verwaltete Artefakte ab V2.1

In einer offenen Unterhaltung unter den Nachrichtenoptionen „Kopie anhängen …“ wählen. Einen relativen Pfad im aktuellen Arbeitsordner eingeben und „Kopieren und anhängen“ bestätigen. Das Limit beträgt **10 MiB pro Datei**. Der Koordinator legt eine eigene Kopie unter `.minimap/chats/<Unterhaltungs-ID>/artifacts/` im bestätigten Inbox-Stamm an. Der Entwurf erhält einen relativen `artifact`-Verweis. Das Entfernen des Verweises aus dem Entwurf löscht keine Datei.

Nur reguläre Dateien und echte Ordner sind zulässig. Pfade über symbolische Verweise, absolute Pfade und `..` sind ausgeschlossen. Die Kopie erhält keine Ausführungsrechte. Aktive Formate erhalten eine zusätzliche Endung `.bin`. Die Inbox zeigt lesbaren Text bis 256 KiB als Text an, bei Binärdaten oder größeren Dateien die Größe. Sie startet kein Systemprogramm und führt weder Markup noch Skripte aus.

## Austausch und globale Vorlagen ab V2.2

In **Einstellungen → Allgemein → Austausch und globale Vorlagen** die gewünschte Aktion wählen und die Vorschau prüfen. Die Ziele sind relative Pfade im bestätigten Hauptordner. Der übergeordnete Ordner muss bestehen. Vorhandene Ziele bleiben unangetastet.

- **Markdown exportieren** erzeugt eine einzelne lesbare Datei, etwa `Review.md`. **Ordner exportieren** erzeugt unter `Review-Archiv` eine archivierte Unterhaltung mit `thread.md` und je einer Datei pro Nachricht. Beide Formate enthalten den Nachrichtentext. Nur Inhalte teilen, die für den Empfänger bestimmt sind. Rollenprofile, lokale Rechte, Sitzungsdaten, Zugangsdaten aus der Konfiguration und Anhangdateien gehören nicht zum Export.
- **Ordner als Historie importieren** liest beispielsweise `Review-Archiv`. Eine bereits vergebene Gesprächs-ID erscheint in der Vorschau als Konflikt. Nach Bestätigung sichert Minimap die eingelesenen Dokumente und im Konfliktfall den gleichnamigen Bestand im lokalen Nutzerdatenordner unter `inbox-history-<Prüfsumme>.json`. Die archivierte Kopie erhält neue IDs. Antworten bleiben verknüpft. Frühere Fragen werden zu passiven Statusmeldungen, automatische Starts und offene Freigaben werden nicht übernommen. Die Obergrenzen sind 512 Einträge, 64 KiB pro Dokument und 10 MiB insgesamt.
- **Profil als globale Vorlage speichern** übernimmt Name, Anbieter, Beschreibung, Fähigkeiten und den ausdrücklich gewählten Rollentext in die lokale Bibliothek. Vorher Rollentext auf vertrauliche Angaben prüfen. **Vorlage für diese Umgebung aktivieren** legt nach Bestätigung ein neues Profil ohne automatischen Start, mit Leserechten und ausschließlich dem Menschen als Kontakt an. Bestehende Profile werden nicht ersetzt. Erweiterte Rechte benötigen die normale lokale Zustimmung.

## Rollenfreigabe und lokale Prüfung

Vor der ersten verwalteten Ausführung in der Inbox **Rollen prüfen** öffnen. Unter **Einstellungen → Inbox › Kommunikation** die bisherige und die vorgeschlagene Rolle vergleichen. Anbieter, Aktivierung, Rechte, Kontakte und die wirksame Vorlage prüfen. Die Zustimmung schließt offene Aufträge ein. Ohne Zustimmung bleibt die Ausführung gesperrt. Eine nachträgliche Änderung erfordert eine neue Prüfung.

Die Desktop-App sucht für verwaltete Ausführungen das mitgelieferte Programm `minimap-inbox` unter `resources/bin`, unter Windows mit der Endung `.exe`. Fehlt es etwa bei `npm run dev`, wird der Turn vor dem Aufruf von Claude abgewiesen. Die App sucht keinen Ersatz im Suchpfad.

Für die isolierte Prüfung `npm run test:e2e -- --stage=fake` verwenden. Dieser Einstieg setzt das temporäre Testprofil und die Ersatzplattform ein. Die Ersatz-CLI verarbeitet den Auftrag im Prozess. Der Pfad zum Testprogramm gilt nur in diesem Testaufbau. Mit `npx vitest run --project node tests/unit/main/adapters/claude-provider/turns.test.ts -t Serverprogramm` lässt sich separat prüfen, dass ein fehlendes Programm den Start verhindert.
