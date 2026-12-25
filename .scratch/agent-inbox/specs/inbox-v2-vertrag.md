# V2 · Architektur und Protokollentwurf

[Entscheidungen](agent-inbox-v2.md) · [Abnahme](inbox-v2-lieferplan.md)

## Lebenszyklus

1. Die Desktop-App oder ein lokaler stdio-Client findet über die bestätigte Git-Zuordnung die logische Inbox. Pro Stamm genau ein Koordinator mit exklusivem Journalzugriff. Andere Prozesse reichen Befehle lokal ein. Bei unklarer Eigentümerschaft sind Starts gesperrt. Sperre, Übergabe, Prozessabsturz und verlegte Worktrees werden vor dem Bau erprobt.
2. Der gemeinsame Dienst prüft Version, Identität, Teilnehmer, Zielrechte, Pfade, Größe und Kette. Kein vom Client gewählter Absender. Dateischreiber bleiben lokal zugeschrieben. Das Profil im Repository beschreibt gewünschte Rechte. Die wirksame Berechtigung ist die Schnittmenge aus lokaler Zustimmung, Verbindungsumfang, Profil, Ziel- und Umgebungsregeln. Widerruf vor jedem schreibenden Schritt prüfen.
3. Der Koordinator reserviert den Schlüssel (Inbox, Akteur, idempotency_key) samt Inhaltsfingerabdruck und IDs dauerhaft. Gleicher Inhalt liefert dieselben IDs, abweichender Inhalt einen Konflikt. Metadaten vor der ersten Nachricht veröffentlichen. Temporäre Datei im Zielordner vollständig schreiben und synchronisieren, atomar ohne Ersetzen veröffentlichen. Nur nach sichtbarer Datei published bestätigen. Bei fehlender sicherer Operation Diagnose statt Teilpublikation.
4. Watcher und Nachabgleich validieren auch direkte Publikationen. Pro Inbox, Nachrichten-ID und Ziel maximal eine Zustellung. Nach Absturz reservierte ID und Inhalt abgleichen. Bereits geschriebene Ergebnisse wiederverwenden. Bei widersprüchlichem Inhalt Konflikt melden. Index und UI folgen der Publikation. Eine gelesene Nachricht bestätigt keine Ausführung.
5. Nur autorisierte Aufträge aktivieren. Historie, Archiv, unbekannte Identitäten und unklare Herkunft führen zu keinem unbeaufsichtigten Start. Neue externe Aufträge benötigen eine vertrauenswürdige Kettenwurzel oder eine menschliche Bestätigung. Neue Thread-IDs erneuern keine Limits. Der Koordinator serialisiert claim und automatischen Start. Einmalige Fortsetzung über (Auftrag, Bedingung) reservieren.
6. Bei jeder Ausführung zuerst Versuch und Provider-Kontext journalisieren. Frühere Frist aus Turn- und Kettenende gilt bis zur Veröffentlichung. Neue Anläufe nur nach bestätigtem Ende und nach Richtlinie. Keine Umschaltung auf einen anderen Provider. Verbindungsverlust nach Arbeitsbeginn bleibt unklar, bis Ergebnis oder Mensch den Zustand klärt.
7. Offline bleibt der lokale Dienst über MCP erreichbar. Bei direkter Dateipublikation während Abwesenheit gegen den letzten vollständigen Abgleich prüfen. Bekannte IDs mit Hash, Branch und Herkunft abgleichen. Erstöffnung, Journalverlust, Import und Branchwechsel führen zu einer sicheren Baseline. Bestätigte, bereits journalisierte Aufträge bleiben separat nachvollziehbar. Kein Auslösen allein wegen mtime.

## Dateien

V1-Beispiele in [der SOP](../../../docs/agents/agent-inbox.md) bleiben lesbar. V2 ist ein Entwurf, der Reader für Version 1 bleibt erhalten. Der folgende Vorschlag für die Feldnamen wird durch die Spikes präzisiert. UUIDs sind zufällig, Zeiten UTC, Dateien UTF-8. Maximal 64 KiB pro Nachricht. Keine Geheimnisse, Autorisierungsbelege oder Ausführungszustände im Markdown.

```yaml
# .minimap/agents/reviewer.md
---
schema_version: 2
id: reviewer
name: Prüfer
provider: claude-code
capabilities: [review, architecture]
activation: addressed
capability_profile: read-only
allowed_targets: [human:owner, agent:builder]
---
Prüfe die referenzierten Änderungen und veröffentliche deine Befunde.
```

```yaml
# .minimap/chats/ce5e6404-bd3a-49fd-ae35-140fc9919d6c/thread.md
---
schema_version: 2
id: ce5e6404-bd3a-49fd-ae35-140fc9919d6c
title: Prüfung des Wiederanlaufs
created_at: 2026-12-12T10:00:00Z
created_by: agent:builder
participants: [human:owner, agent:builder, agent:reviewer]
mode: addressed
lifecycle: open
---
```

```yaml
# 5c4eedad-4d24-42b7-a205-d609c7c24b78.md im selben Ordner
---
schema_version: 2
id: 5c4eedad-4d24-42b7-a205-d609c7c24b78
thread_id: ce5e6404-bd3a-49fd-ae35-140fc9919d6c
created_at: 2026-12-12T10:01:00Z
from: agent:builder
to: [agent:reviewer]
kind: assignment
reply_to: null
correlation_id: 4a8f3d09-cd58-462b-889e-288064d1cf6f
expects_response: true
context:
  branch: feature/recovery
references:
  - kind: artifact
    path: src/main/agent-inbox/delivery-engine.ts
---
Bitte prüfe die Frist nach dem Wiederanlauf.
```

Die Beispielkette stammt aus einem früheren autorisierten Auftrag. Verweise auf Epics tragen id, Features, Tickets und Artefakte tragen path. Nur relative, innerhalb des autorisierten Stamms aufgelöste Ziele. Absolute Pfade, Traversal, ausbrechende Verweise, falsche IDs, Duplikate und unbekannte Versionen diagnostizieren. Vorhandene Dokumente bleiben unverändert. Korrektur mittels reply_to. Die generierten JSON-Schemas folgen den Valibot-Definitionen. Optionaler Export nach .minimap/inbox/schemas/.

## MCP · vorgeschlagener Vertrag

Ein Server je stdio-Verbindung spricht mit dem gemeinsamen Koordinator. Die Einrichtung erzeugt auf Wunsch einen kopierbaren Pfad. Die Zuordnung zum Projekt gewährt keine Rechte. Vor Freigabe nur minimale Auskunft und Registrierungsanfrage. Identitätsbindung, sichere lokale IPC und Start nach Auslieferung bleiben Spikes. Antworten haben entweder value oder reason aus einer geschlossenen Menge. Ergebnis zusätzlich kurz als Markdown darstellbar. Listen verwenden opaque cursor, limit und next_cursor. Jeder Schreibbefehl trägt idempotency_key. IDs werden durch den Dienst zugeteilt oder auf Sichtbarkeit und Zugehörigkeit geprüft.

| Werkzeug | Eingaben neben dem Verbindungskontext | Rückgabe und Wirkung |
|---|---|---|
| get_inbox_info | unterstützte Versionen | Version, Umgebung, Identität, Rechte, Arten, Dispatcher |
| register_agent | Name, Fähigkeiten, gewünschte Dauer und Rechte | Antrag oder gebundene Identität, Ablauf |
| list_agents | Fähigkeit, Suchtext | erlaubte Ziele mit Verfügbarkeit und Aktivierungsart |
| list_threads | Filter, Cursor | zugängliche Unterhaltungen |
| read_thread | thread_id, Cursor | veröffentlichte Nachrichten und Verweise |
| list_messages | Zustand, Cursor | persönliche Zustellungen, keine implizite Übernahme |
| send_message | thread_id oder neuer Titel, to, kind, body, expects_response, Kontext, Priorität | Beleg mit Thread-, Nachrichten-ID und bekanntem Zustand je Ziel |
| reply | Eltern-ID, Text, optionale Aktivierungsabsicht | verknüpfte Nachricht, passiv als Standard |
| delegate | Ursprung, Ziele, Zielbeschreibung, Quelle, Entscheidungen, Artefakte, offene Fragen, nächster Schritt, Priorität | strukturierte Übergabe, Zustellungen, später Fortsetzungsbedingung |
| ask_human | Frage, Kontext, Optionen, Vorschlag, Wirkung, Priorität | Nachricht und offene Aktions-ID |
| claim_delivery | Zustell-ID, erwartete Revision | exklusiver Anspruch mit Ablauf und neuer Revision |
| acknowledge | Zustell-ID, Anspruch, Phase, ggf. Ergebnis-ID | Empfang, Arbeitsbeginn, Fortgang oder Abschluss getrennt bestätigen; Beginn und Fortgang verlängern den Anspruch |
| delivery_status | Nachrichten- oder Zustell-ID | zulässige Zustände, Gründe und Versuche |
| wait_for_reply · V2.1 | Eltern-ID, kurze Frist | Ergebnis-ID oder Zeitablauf ohne Modellaufruf |

```json
{"name":"send_message","arguments":{"idempotency_key":"review-42-1","title":"Prüfung des Wiederanlaufs","to":["agent:reviewer"],"kind":"assignment","body":"Bitte prüfe die Frist nach dem Wiederanlauf.","expects_response":true}}
```

```json
{"value":{"thread_id":"ce5e6404-bd3a-49fd-ae35-140fc9919d6c","message_id":"5c4eedad-4d24-42b7-a205-d609c7c24b78","published":true,"deliveries":[{"recipient":"agent:reviewer","state":"pending_reconciliation"}]}}
```

Vorgeschlagene Gründe: invalid_input, unsupported_version, unauthorized, revoked, missing, conflict, unavailable, busy, expired, limit_reached, uncertain. Keine Rohdiagnosen fremder Prozesse. Eine Anerkennung des Empfangs ist kein Arbeitsabschluss. Vor Beginn darf eine abgelaufene Übernahme wieder freigegeben werden. Nach Beginn sperrt unklar eine Wiederholung. Eine verspätete Bestätigung eines alten Anspruchs darf den Nachfolger nicht überschreiben.

## Integration

Der Dispatcher verwendet den vorhandenen Provider-Port und die zentrale Session-Zugangsentscheidung. Automatisches Anhängen, Stoppen, Umbenennen und Start sind gegeneinander reserviert. Keine Eingabe in laufende Terminals. Verwaltete Ausführungen erhalten nur das geprüfte Inbox-MCP. Q188 ist eine explizite Erweiterung der bisherigen Startoptionen. Alte Jobs ohne Nachweis bleiben gesperrt. Keine Hooks, API-Schlüssel, Freigabeumgehung oder automatische Änderung der Claude-Konfiguration. Admin-Operationen bleiben beim Menschen. Keine Registrierung einer vorhandenen interaktiven Session. Das Aufgaben-Board behält die Hoheit über Tickets.

Die Versionsumstellung beginnt mit einer Vorschau: bekannte V1-Dokumente lesen, offene Fragen und laufende Zustellungen zuordnen, fehlende Journalteile kennzeichnen, Sicherung vor jeder bestätigten Umschreibung. Abbruch lässt den alten Bestand nutzbar. Eine Wiederholung prüft bestehende IDs und Fingerabdrücke vor jedem Schritt.
