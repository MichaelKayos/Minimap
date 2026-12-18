---
title: "Projekt-Dashboard als Startseite"
description: "Ein Dashboard als erste Ansicht: je Ordner ein Überblick über Sessions, Tickets, Dateien und Git, und auf der Startseite einer über alle Ordner."
---

# Projekt-Dashboard als Startseite

Wunsch des Nutzers (14. Dezember 2026): ein Projekt-Dashboard als neue Homepage, auf zwei Ebenen.

- **Im Umgebungsfenster:** Die erste Ansicht eines Ordners ist ein Dashboard des Projekts: was dich braucht (Sessions, Tickets in Nachprüfen), was läuft, was sich zuletzt geändert hat (Dateien, Tickets, Commits, Worktrees), und von dort mit einem Klick in Workspace, Board oder Datei.
- **Auf der Startseite:** Die Liste der zuletzt geöffneten Ordner wird zu einem Überblick über alle Projekte: je Ordner, ob dich etwas braucht, was läuft, wie weit das Board ist.

Offen ist die Informationsarchitektur: welche Inhalte auf welche Ebene gehören, in welcher Rangfolge, und wie sie sich zu Workspace, Sessions-Übersicht, Board und Seitenleiste verhalten, ohne sie zu verdoppeln. Diese Frage klären ein Feature-Research (`research/projekt-dashboard/`) und ein Clickdummy (`prototype/`).

## Entscheidungen

1. Das Dashboard ist die erste Ansicht im Ordnerfenster. Das Raster bleibt als eigene Ansicht „Alle Sessions“ in der Seitenleiste.
2. Name der Ansicht: „Dashboard“ (DE und EN).
3. Tickets in der Prüfspalte stehen in einem eigenen Block „Zur Prüfung“, ohne Amber; „braucht dich“ bleibt Sessions vorbehalten.
4. Git-Angaben (Commits, geänderte Dateien) sind gewollt; ADR 0016/0017 werden durch ein neues ADR nachgezogen.
5. „Seit deinem Besuch“ vergleicht mit dem Zeitpunkt, an dem der Ordner zuletzt verlassen wurde (Fenster geschlossen oder länger im Hintergrund); der Vergleichspunkt steht sichtbar da, „Alles gesehen“ rückt ihn nach.
6. Der erste Clickdummy zeigt nur das Dashboard im Ordnerfenster, mit echten Bereichen dieses Repos; die Startseite folgt in einer späteren Runde.
7. Runde 2 gilt für beide Fenster. Das Startfenster bietet Projektwahl, Composer und die zuletzt geöffneten Projekte mit ihrem verfügbaren Status. Der detaillierte Stand gehört ins geöffnete Projekt.
8. Der Composer startet eine neue Session mit Strg oder Cmd + Enter. Enter erzeugt einen Zeilenumbruch. Anbieterzugriff, Freigaben und Startlogik bleiben erhalten. Fehlende Angaben ergänzt der bestehende Dialog.
9. Entwürfe bleiben während der Nutzung je Projekt getrennt. Beim Fensterwechsel darf ein vorhandener Auftrag weder überschrieben noch doppelt gestartet werden.
10. Die Startseite nutzt vorhandene Ansichten. Der Ausblick aus dem Clickdummy gehört nicht zum Produktumfang. Ein explizites Navigationsziel hat Vorrang vor dem Dashboard.

## Verhalten der Umsetzung

- Die Startseite übergibt den Entwurf an das ausgewählte Projekt. Erst dort startet der Nutzer die Session. Der Direktstart verwendet das bestehende Leseprofil. „Mit Optionen“ öffnet den Dialog mit dem Auftrag. Ungesendete Texte liegen nur im Speicher des jeweiligen Fensters.
- Bei einer Hintergrundpause ab fünf Minuten zählt der Moment, an dem das Fenster den Fokus verlor. Beim Schließen gilt der letzte aktive Zeitpunkt. Der Vergleich je Projekt liegt in den lokalen Einstellungen.
- Der Rückblick zeigt bis zu fünf Aktivitäten aus den aktiven Sessions, neu erkannten Worktrees und den zehn jüngsten Commits der Hauptlinie. Tickets und geänderte Dateien haben keinen verlässlichen Änderungszeitpunkt in den vorhandenen Daten. Sie erscheinen deshalb im aktuellen Stand. Siehe [ADR 0027](../../docs/adr/0027-projekt-dashboard-liest-git.md).
- Im Startfenster stammen die Zahlen aus der vorhandenen Sessionübersicht. Die App öffnet die Boards und Git-Repositories der anderen Ordner dafür nicht.

## Pläne

- Umsetzung in zwei Wellen. Zuerst [Projektstand](issues/01-projektstand.md) und [Composer](issues/02-composer.md), dann [Dashboard](issues/03-dashboard.md) und [Startfenster](issues/04-startfenster.md).

<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-12-14)

**Recommendation:** reshape — **confidence:** low

Das Problem ist belegt, aber an anderer Stelle als im Wunsch: Wer viele Agenten parallel führt, übersieht wartende Sessions und verliert nach Pausen die Orientierung, auch mit eingebauter Übersicht. „Wer braucht mich“ für Sessions zeigt Minimap schon an vier Stellen; offen sind Tickets in der Prüfspalte und „was ist seit meinem letzten Blick passiert“. Das Dashboard wird erste Ansicht (Entscheidung des Nutzers), sein Kern sind „Zur Prüfung“ und „Seit deinem Besuch“; Session-Status, Board und Inbox nur als kurze Listen mit Sprung; die Startseite zeigt je Ordner nur Zahlen.

**Key findings**
- [signal] Wartende Agenten bleiben bei paralleler Arbeit unbemerkt; das gilt auch für Nutzer, die schon eine Übersicht haben, wenn ein Gesehen-Zustand fehlt oder der Status unzuverlässig ist (F-001, F-070, F-071)
- [observation] Minimap zeigt „braucht dich“ für Sessions schon im Raster, in der Seitenleiste, auf der Startseite und in der Inbox (F-024)
- [observation] Tickets in der Prüfspalte zählt keine Ansicht außerhalb des Boards, und einen Zeitpunkt „zuletzt gesehen“ gibt es nicht (F-026, F-027)
- [signal] Nutzer verlangen kleine Zustände an der Liste, kein eigenes Dashboard, und wollen die erste Ansicht selbst wählen (F-072, F-019)
- [observation] Commits im Hauptordner brauchen ein neues ADR, ein Kostenmodul widerspricht PRODUCT.md (F-031, F-032)

**Riskiest assumptions and proposed experiments**
- Der Mehrwert liegt in Rückkehr und Prüfspalte (A-02, A-13) → EXP-01: Aufgabentest mit Clickdummy, 4 von 5 beantworten drei Rückkehrfragen in 60 s richtig
- Dashboard als erste Ansicht verlängert den Weg zur Arbeit nicht (A-03, A-06) → EXP-02: T1 und T4 mit höchstens so vielen Klicks wie heute
- Erste Ansicht ohne Bruch von Raster, Zurück/Vor, Workspace baubar (A-11) → EXP-07: Spike, 1 Tag

**Proposed first slice:** Dashboard als erste Ansicht mit Braucht dich, Zur Prüfung, Seit deinem Besuch (Sessions, Worktrees, Ticketspalten), Läuft, Stand je Feature; Raster bleibt als „Alle Sessions“; Bau erst nach EXP-01.

Story proposals and experiments are proposals and require product-owner review.

Full dossier: [research/projekt-dashboard/dossier.md](research/projekt-dashboard/dossier.md)
<!-- feature-discovery-research:end -->

## Comments

- Clickdummy Runde 1: [prototype/dashboard/clickdummy.html](prototype/dashboard/clickdummy.html), Anleitung und Hash-Links im [README](prototype/dashboard/README.md).

- Runde 2 (18.12.2026) untersucht den direkten Sessionstart im ausgewählten Projekt. Der zentrierte Composer steht vor Projektstand und Sprüngen. Die Projektwahl zeigt zusätzlich den Überblick je Ordner. [Clickdummy und Bedienwege](prototype/startseite/README.md) · [Recherche und Testplan](research/projekt-dashboard/iterations/ITER-02/research.md). Die Kombination beider Ebenen ist ein Entwurf für den Vergleich mit Runde 1.
