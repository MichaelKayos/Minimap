---
title: "Kosten und Analytics"
description: "Tokens, Kosten und Dauer der Sessions eines Ordners, nach Epic, Feature, Ticket, Ticket-Typ, Session, Provider, Modell und Effort."
sessions: ["c7e2929c-bb11-4ad2-aa14-fec5d328e19a"]
---

# Kosten und Analytics

## Ziel

Wer mit Claude-Code-Agenten baut, weiß heute nicht, was ein Feature, ein Ticket oder eine einzelne Session verbraucht hat. Die Zahlen stehen in den Transkripten der Sessions, aber verstreut, pro Nachricht und ohne Bezug zu Tickets. Minimap sammelt sie und zeigt eine Aufschlüsselung: für den ganzen Ordner, je Epic, je Feature, je Ticket, je Ticket-Typ, je Session und je Modell.

## Nutzer

- **Ich:** sehe, was meine Arbeit an einem Ticket oder Feature gekostet hat und welche Sessions teuer waren.
- **Team:** soll später dieselben Zahlen sehen können. Dafür gibt es einen eigenen Schritt (Ticket 09). Zuerst rechnet jeder Rechner nur mit seinen eigenen Sessions.

## Entscheidungen (2026-12-08)

- **Grundlage:** Tokens werden immer angezeigt. Dazu kommt ein geschätzter Betrag aus einer eingebauten Preistabelle je Modell, die der Nutzer überschreiben kann. Geld steht immer mit dem Wort „geschätzt (API-Preise)“ da, in Deutsch und Englisch. Wer ein Abo nutzt, zahlt diesen Betrag nicht. Meldet eine Quelle selbst einen Betrag (siehe Ticket 01), ist er als „gemeldet“ gekennzeichnet (am 2026-12-18 geändert: gemeldet und geschätzt stehen nebeneinander).
- **Teilen:** Zuerst lokal, aus den Transkripten dieses Rechners, mit einem lokalen Speicher. Ein späterer Schritt schreibt eine Momentaufnahme ins Repo (Ticket 09).
- **Zusammenfassen:** Subagenten zählen zu ihrer Session. Eine Session, die eine andere gestartet hat (*Gestartet aus*), behält ihre eigene Zeile. Ihre Summe erscheint unter der startenden Session und unter ihrem Ticket, ohne doppelt zu zählen.
- **Orte (geändert nach dem Klick-Dummy, 2026-12-08):** Kosten stehen nur in eigenen Ansichten: einer Übersicht „Kosten“ und eigenen Seiten für Feature, Ticket und Session. Session-Raster, Kacheln, Session-Baum, Seitenleiste, Workflow-Board, Feature-Überschriften und Ticket-Details bleiben ohne Beträge. Eingang ist ein Knopf „Kosten“ im Kopf des Session-Rasters (neben „Features“, „Beendet“, „Archiv“) und im Kopf der Feature-Liste (neben „Workflow konfigurieren“). Budgets und Warnungen sind vorerst nicht vorgesehen.
- **Verlauf:** Claude Code löscht alte Transkripte (`cleanupPeriodDays`, standardmäßig 30 Tage). Minimap führt deshalb ein lokales **Kostenbuch** mit den Summen je Session. Diese Summen bleiben, wenn das Transkript verschwindet.
- **Session an mehreren Tickets:** Jedes Ticket zeigt die vollen Kosten der Session mit dem Hinweis „geteilt mit n Tickets“. In den Summen für Feature und Ordner zählt die Session nur einmal.

## Umfang

- **Quellen:** die Transkripte unter `~/.claude/projects/<Projekt>/<Session>.jsonl` und `…/<Session>/subagents/agent-<ID>.jsonl`, und was Ticket 01 sonst noch findet. Je Assistenten-Nachricht steht dort `message.usage`: `input_tokens`, `output_tokens`, `cache_creation_input_tokens` (geteilt in `ephemeral_5m` und `ephemeral_1h`), `cache_read_input_tokens`, `server_tool_use` (Websuche, Abruf), `service_tier`, `speed` und das Modell in `message.model`.
- **Doppelte Zeilen:** Eine Antwort steht als mehrere Zeilen mit derselben `message.id` und derselben `usage` im Transkript, eine Zeile je Inhaltsblock. Gezählt wird jede `message.id` nur einmal (geprüft 2026-12-08 an einem Transkript dieses Repos).
- **Gemeldete Kosten und Dauer:** die Zeilen `cost-state` im Transkript der Session (siehe Entscheidungen 2026-12-18).
- **Zuordnung:** Session → Ticket über `sessions:` in der Frontmatter des Tickets; Session → Feature direkt über `sessions:` in der `spec.md`; Session → Epic über die Verknüpfung aus Ticket 13. Ticket → Feature über den Ordner, Feature → Epic über `epic:`, Feature → Ordner. Sessions aus Git-Worktrees des Ordners zählen zum Ordner, obwohl ihre Transkripte unter einem eigenen Projektordner liegen. Sessions ohne Ticket, Feature und Epic landen unter „Ohne Ticket“, auch Fremde Sessions.
- **Aufschlüsselung:** nach Epic, Feature, Ticket, Ticket-Typ, Session, Provider, Modell, Effort, nach Art der Tokens (Eingabe, Ausgabe, Cache schreiben, Cache lesen) und nach Tag.

## Entscheidungen (2026-12-18)

- **Mindestumfang je Session:** Session-ID, Tokens Eingabe und Ausgabe, gemeldete Kosten, Dauer und Zeitpunkt (Beginn und Ende). Was davon fehlt, macht den Datensatz nicht ungültig; die Lücke wird angezeigt.
- **Gemeldete Kosten:** Claude Code schreibt Zeilen `{"type":"cost-state"}` ins Transkript der Session (geschrieben am Ende jedes Laufs; enthält Subagenten, Verdichtungen und Hintergrundaufrufe, bei Abzweigungen auch den Ursprung; siehe `research/verbrauch-quellen.md`): `totalCostUSD`, je Modell `costUSD` und Tokens, `startTime`, `totalDuration`, `totalAPIDuration`, `totalToolDuration`. Die Werte wachsen über die Laufzeit und über *Fortsetzen* hinweg; die letzte Zeile gilt. Das ist der Betrag, den `/cost` zeigt. Gemeldet und geschätzt stehen nebeneinander, keiner ersetzt den anderen. Gemeldete Kosten gibt es nur je Session und Modell, nicht je Tag; der Verlauf je Tag bleibt geschätzt.
- **Dauer:** Beide Werte werden gezeigt: **Laufzeit** (`totalDuration`, die Zeit, in der Claude Code lief; geschlossene Zeiten zählen nicht) und **Modellzeit** (`totalAPIDuration`, die Zeit in Anfragen an das Modell). Fehlt `cost-state`, gilt als Laufzeit die Spanne vom ersten bis zum letzten Zeitstempel, gekennzeichnet als „aus Zeitstempeln“, und die Modellzeit bleibt leer.
- **Zeitpunkt:** Beginn und Ende je Session sind der erste und letzte Zeitstempel ihrer Nachrichten (lokale Zeit in der Anzeige, ISO 8601 mit Zone im Export).
- **Epic:** Feature → Epic über `epic:` in der `spec.md`. Sessions, die „Neue Session in diesem Epic“ startet, werden mit ihrem Epic verknüpft, lokal beim Nutzer in `epic-sessions.json` im Benutzerdatenordner, nicht im Repo (Ticket 13) und zählen im Epic, nicht unter „Ohne Ticket“. Der Sessions-Reiter bleibt ohne Epics (workflow-board, Entscheidung 14).
- **Provider, Modell, Effort:** Jede Antwort wird mit Provider, Modell und Effort erfasst und lässt sich danach aufschlüsseln. Im Transkript stehen je Assistenten-Zeile `message.model` (das tatsächlich genutzte Modell, gilt für den Preis), `requestedModel` (das angefragte) und `effort` (je Antwort; eine Session kann mehrere Stufen mischen), je Session in Zeilen `api-request-route` der `provider` (bisher gesehen: `anthropic`) und die Anmeldung (`credential`: `login`, `none`). Provider meint zweierlei: den Provider der Session in Minimap (Claude, Gemini) und, bei Claude, den Weg zur API (Anthropic, Bedrock, Vertex). Gesehen 2026-12-18 in 84 Transkripten dieses Repos.
- **Abzweigungen (2026-12-19):** Eine Session aus `--fork-session` kopiert den Verlauf ihres Ursprungs; die kopierten Zeilen zählen nur beim Ursprung, mit ihren Antworten, Prompts, Turns, Verdichtungen, Werkzeugfehlern und Zeitstempeln. Nur kopierte Antworten tragen `requestSessionId`; die übrigen kopierten Zeilen erkennt Minimap an ihrer Stelle am Anfang der Datei (gesehen an einem echten Fork-Transkript). Von ihren gemeldeten Kosten wird der Stand des Ursprungs abgezogen, als die Abzweigung entstand (seine letzte `cost-state` bis zur letzten kopierten Antwort), nicht seine letzte; ist der Ursprung nicht bekannt, steht „enthält Ursprung“ dabei.
- **Verdichtungen (2026-12-19):** Aufrufe aus `model-calls/calls.jsonl.record` zählen nicht zur Schätzung. Sie stecken nur im gemeldeten Betrag, der darum höher liegt; die Ansicht sagt das.
- **Momentaufnahme (2026-12-19):** eine Datei je Rechner unter `.minimap/usage/<Bezeichnung>.json`, nur auf Klick, nur Summen (Ticket 09). Gekennzeichnet mit einer umbenennbaren Bezeichnung, vorgegeben der Hostname bis zum ersten Punkt, damit der Name des Besitzers nicht ungefragt im Repo steht, und mit einer zufälligen `machineId`, an der Minimap die eigene Datei erkennt (lokal in `machine-label.json`).
- **Kennzahlen (2026-12-19):** Neben Tokens und Kosten zählt Minimap je Session, was das Transkript hergibt: Werkzeugaufrufe je Werkzeug und ihre Fehler, Subagenten je Typ, geänderte Dateien und Zeilen, Prompts, Turns, Verdichtungen, Skills, Websuchen, Werkzeugzeit, Pull Requests, Worktree (Ticket 12). Sie stehen überall, wo Kosten stehen. Die Pfade geänderter Dateien bleiben lokal im Kostenbuch; die Momentaufnahme fürs Team bekommt nur Zahlen.
- **Ticket-Typ:** der Typ aus `**Type:**` im Ticket (task, bug, research, prototype, grilling, review; ohne Angabe `task`). Wo der Wunsch „Task“ sagte, ist dieser Typ gemeint, nicht nur der Wert `task`. Die Kosten lassen sich auch nach Typ aufschlüsseln; eine Session an Tickets verschiedener Typen zählt bei jedem Typ einmal (Ticket 04).

## Nicht im Umfang

- Nichts an Claude Code ändern: keine Hooks, keine Konfiguration für OpenTelemetry oder die Statuszeile, keine Einstellungen. Minimap liest nur (siehe `PRODUCT.md`).
- Abrechnungsdaten aus der Anthropic Console oder der API. Das bräuchte einen Schlüssel und Netz.
- Budgets und Warnungen, wenn ein Betrag überschritten wird. Das ist vielleicht später ein eigenes Ticket.
- Echte Kosten für Abos (Pro, Max, Team). Die gibt es nicht pro Nachricht.

## Prototyp

Der Klick-Dummy ist eine eigenständige HTML-Seite im Aufbau der App (Titelleiste, Explorer, Statusleiste, Seiten mit Zurück-Link, Überschrift und Metazeile), mit Beispieldaten und Beispielpreisen. Er wird nicht weiterverwendet: [prototype/kosten/index.html](prototype/kosten/index.html).

Entschieden am 2026-12-08: **Variante A, Drill-down.** „Kosten“ zeigt die Summe mit sichtbarer Einordnung, den Verlauf je Tag, die Features als Zeilen wie in der Feature-Liste (mit „% des Ordners“), „Ohne Ticket“ abgesetzt darunter und die fünf teuersten Sessions. Ein Klick führt zum Feature (Tickets), zum Ticket (Sessions) und zur Session (nach Modell, nach Art der Tokens, Verlauf). Variante B (eine Seite mit umschaltbaren Listen) ist verworfen.

Nach einer Critique (Impeccable) und einem Polish-Durchgang zeigt der Dummy außerdem:
- Die Einordnung des Betrags steht sichtbar unter der Summe, nicht im Tooltip: API-Preise oder eigene Preise mit Stand, Abo-Hinweis, gemeldete Beträge, laufende Session.
- Ein unbekannter Preis erscheint nie als 0,00 $, sondern als „Preis unbekannt“ oder „+ unbekannt“, mit dem Link „Preis eintragen“.
- Leerer Zeitraum: „Keine Tokens in den letzten 7 Tagen. Zuletzt aktiv am …“ mit „Alles anzeigen“.
- Der Zurück-Link führt dorthin, woher man kam; die Adresse ändert sich mit, und Alt+Links geht zurück.
- Der Verlauf ist mit der Tastatur bedienbar (Pfeiltasten, Pos1, Ende) und sagt den gewählten Tag an.
- „Preise konfigurieren“ gibt es nur auf der Übersicht; die CSV-Knöpfe gelten für die Seite („CSV des Features“ usw.).

Entschieden am 2026-12-08: Preise werden in der App bearbeitet, in einem Dialog. Die Übersicht „Kosten“ öffnet ihn über den Knopf „Preise konfigurieren“, gestaltet wie „Workflow konfigurieren“ der Feature-Liste (Ticket 08).

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern.

- **Abdeckung:** Die Spezifikation deckt G17 und US07 (Tokens, Cache, Subagents, „geschätzt (API-Preise)“, keine doppelte Zählung).
- **Kosten je abgenommenem Ticket** (11.1) als Kennzahl statt Kosten je Session allein; braucht den Abschluss aus [Verified Delivery](../verified-delivery/spec.md).
- **Projekt-Analytics** (G26, später): Durchlaufzeit, Review-Zeit, Nacharbeit, blockierte Zeit; keine Metrik „mehr Tokens = mehr Leistung“. Daten bleiben lokal; ein Export nur bewusst und ohne Prompts, Pfade oder Quelltext.
- **Budgets** (G27): stehen unter „Nicht im Umfang“, vielleicht später als eigenes Ticket; der Autopilot schließt Kostengrenzen ebenfalls aus (`always-on-agents`, Q28). Die Recherche sieht sie höchstens als Opt-in für den Autopiloten, nach verlässlicher Messung.

## Tickets

[issues/](issues/)
