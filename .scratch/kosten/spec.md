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
- **Orte:** eine eigene Ansicht „Kosten“, Summen im Workflow-Board (Feature) und in den Ticket-Details, und Tokens und Betrag der laufenden Session an Kachel und Session-Baum, die live nachziehen. Budgets und Warnungen sind vorerst nicht vorgesehen.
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

## Tickets

[issues/](issues/)
