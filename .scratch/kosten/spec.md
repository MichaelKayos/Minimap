---
title: "Kosten und Analytics"
description: "Tokens und geschätzte Kosten aus den Sessions eines Ordners, aufgeschlüsselt nach Ordner, Feature, Ticket, Session und Modell."
---

# Kosten und Analytics

## Ziel

Wer mit Claude-Code-Agenten baut, weiß heute nicht, was ein Feature, ein Ticket oder eine einzelne Session verbraucht hat. Die Zahlen stehen in den Transkripten der Sessions, aber verstreut, pro Nachricht und ohne Bezug zu Tickets. Minimap sammelt sie und zeigt eine Aufschlüsselung: für den ganzen Ordner, je Feature, je Ticket, je Session und je Modell.

## Nutzer

- **Ich:** sehe, was meine Arbeit an einem Ticket oder Feature gekostet hat und welche Sessions teuer waren.
- **Team:** soll später dieselben Zahlen sehen können. Dafür gibt es einen eigenen Schritt (Ticket 09). Zuerst rechnet jeder Rechner nur mit seinen eigenen Sessions.

## Entscheidungen (2026-12-08)

- **Grundlage:** Tokens werden immer angezeigt. Dazu kommt ein geschätzter Betrag aus einer eingebauten Preistabelle je Modell, die der Nutzer überschreiben kann. Geld steht immer mit dem Wort „geschätzt (API-Preise)“ da, in Deutsch und Englisch. Wer ein Abo nutzt, zahlt diesen Betrag nicht. Meldet eine Quelle selbst einen Betrag (siehe Ticket 01), hat er Vorrang vor der Schätzung und ist auch so gekennzeichnet.
- **Teilen:** Zuerst lokal, aus den Transkripten dieses Rechners, mit einem lokalen Speicher. Ein späterer Schritt schreibt eine Momentaufnahme ins Repo (Ticket 09).
- **Zusammenfassen:** Subagenten zählen zu ihrer Session. Eine Session, die eine andere gestartet hat (*Gestartet aus*), behält ihre eigene Zeile. Ihre Summe erscheint unter der startenden Session und unter ihrem Ticket, ohne doppelt zu zählen.
- **Orte (geändert nach dem Klick-Dummy, 2026-12-08):** Kosten stehen nur in eigenen Ansichten: einer Übersicht „Kosten“ und eigenen Seiten für Feature, Ticket und Session. Session-Raster, Kacheln, Session-Baum, Seitenleiste, Workflow-Board, Feature-Überschriften und Ticket-Details bleiben ohne Beträge. Eingang ist ein Knopf „Kosten“ im Kopf des Session-Rasters (neben „Features“, „Beendet“, „Archiv“) und im Kopf der Feature-Liste (neben „Workflow konfigurieren“). Budgets und Warnungen sind vorerst nicht vorgesehen.
- **Verlauf:** Claude Code löscht alte Transkripte (`cleanupPeriodDays`, standardmäßig 30 Tage). Minimap führt deshalb ein lokales **Kostenbuch** mit den Summen je Session. Diese Summen bleiben, wenn das Transkript verschwindet.
- **Session an mehreren Tickets:** Jedes Ticket zeigt die vollen Kosten der Session mit dem Hinweis „geteilt mit n Tickets“. In den Summen für Feature und Ordner zählt die Session nur einmal.

## Umfang

- **Quellen:** die Transkripte unter `~/.claude/projects/<Projekt>/<Session>.jsonl` und `…/<Session>/subagents/agent-<ID>.jsonl`, und was Ticket 01 sonst noch findet. Je Assistenten-Nachricht steht dort `message.usage`: `input_tokens`, `output_tokens`, `cache_creation_input_tokens` (geteilt in `ephemeral_5m` und `ephemeral_1h`), `cache_read_input_tokens`, `server_tool_use` (Websuche, Abruf), `service_tier`, `speed` und das Modell in `message.model`.
- **Doppelte Zeilen:** Eine Antwort steht als mehrere Zeilen mit derselben `message.id` und derselben `usage` im Transkript, eine Zeile je Inhaltsblock. Gezählt wird jede `message.id` nur einmal (geprüft 2026-12-08 an einem Transkript dieses Repos).
- **Zuordnung:** Session → Ticket über `sessions:` in der Frontmatter des Tickets, Ticket → Feature über den Ordner, Feature → Ordner. Sessions ohne Ticket landen unter „Ohne Ticket“, auch Fremde Sessions.
- **Aufschlüsselung:** nach Modell, nach Art der Tokens (Eingabe, Ausgabe, Cache schreiben, Cache lesen) und nach Tag.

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
