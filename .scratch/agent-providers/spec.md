---
title: "Agent Providers"
description: "Claude Code, Codex und weitere Agenten in einer Umgebung starten, beobachten und übergeben. Anbieter und Bedienung lassen sich unabhängig wählen."
---

# Agent Providers

## Produktziel vom 13. Dezember 2026

Minimap soll für die tägliche Code-Arbeit sowohl die Claude- als auch die Codex-Desktop-App ersetzen. Im selben Projekt kann eine Entwicklerin mit beiden Anbietern planen, programmieren, testen und Änderungen prüfen. Sie wählt Anbieter und Bedienart im selben Dialog. Sie muss keine Unterhaltung kopieren, um einen Arbeitsstand prüfen zu lassen. Der Zugriff auf eine andere Session oder die Weitergabe von Inhalten setzt eine ausdrückliche Auswahl voraus.

Maßstab ist der [durchgängige Arbeitsablauf je Anbieter](specs/kompatibilitaet.md). Die beiden Desktop-Apps dienen als Referenz für Fähigkeiten. Minimap verwendet dafür die gemeinsamen Projekt-, Session- und Workspace-Funktionen. Ein Terminal bleibt eine bewusste Wahl. Fehlt im Chat eine Fähigkeit, muss die Oberfläche das vor dem Start zeigen.

[Clickdummy öffnen](prototype/anbieter/clickdummy.html) · [Szenen und Sichtung](prototype/anbieter/README.md) · [Technische Befunde](research/README.md)

[Anbieter in der App ausprobieren und Grenzen des Prüfzweigs](specs/pruefzweig.md)

[Übergabe und Abnahme vom 13. Dezember 2026](specs/abnahme-2026-12-13.md) · 15 Tickets zum Nachprüfen, zwei mit offenen Nachweisen.

Am 12. Dezember 2026 in neun Runden beschlossen. Die 134 Entscheidungen aus dem Entwurf und die Ergänzungen aus der Sichtung beschreiben das Ziel. Die [Kompatibilitätsmatrix](specs/kompatibilitaet.md) trennt vorhandenen Code von geprüften Fähigkeiten. Der [Lieferplan](specs/lieferplan.md) ordnet die Tickets nach Abhängigkeiten.

Eine Entwicklerin beginnt in Claude Code, öffnet parallel ein Codex-Terminal und lässt Codex später eine feste Fassung prüfen. Sie sieht, wer gerade schreibt, welche Daten an welches Konto gehen und wie sie die Ergebnisse zurückgeben kann. Auch bei einer fehlenden CLI bleibt ihr Projekt bedienbar.

| Entscheidungen | Dokument |
| --- | --- |
| Q1–19 | Produkt und Lebensdauer auf dieser Seite |
| Q20–33, Q101–111 | [Architektur und Vertrag](specs/architektur.md) |
| Q34–50 | [Bedienung](specs/bedienung.md) |
| Q51–66 | [Codex](specs/codex.md) |
| Q67–82 | [Zusammenarbeit](specs/zusammenarbeit.md) |
| Q83–89, Q94–99 | [Speicherung und Betrieb](specs/speicherung.md) |
| Q90–93, Q100 | [Migration und Messung](specs/migration.md) |
| Q112–116, Q132–134 | [Lieferplan](specs/lieferplan.md) und [Clickdummy](prototype/plan.md) |
| Q117–128 | [Vertrauen, Diagnose und Verbrauch](specs/betrieb.md) |
| Q129–131 | [Abnahme und Kompatibilität](specs/kompatibilitaet.md) |

## Produktgrenzen

**Q1 · Anbieter** — Die Agentenlaufzeit bestimmt den Anbieter. Claude Code bleibt Claude Code, auch wenn ein anderes System das Modell bereitstellt. Ausnahme: Ollama, für das Minimap selbst die Laufzeit stellt ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)).

**Q2 · Session-Art** — Jeder Anbieter kann Terminal, nativen Chat oder beides anbieten. „Neues Terminal“ öffnet weiterhin eine eigenständige Shell.

**Q3 · Bedienung wechseln** — Bei nachgewiesener Unterstützung behält die Session Gespräch, ID, Verlauf und Verknüpfungen. Erst nach bestätigter Freigabe darf der neue Schreiber beginnen.

**Q4 · Anbieter wechseln** — Eine ausdrückliche Übergabe erzeugt eine verknüpfte neue Session. Der Nutzer wählt den Kontext. Das Original bleibt erhalten.

**Q5 · Externe Sessions** — Laufende, beendete und fortsetzbare Gespräche aus Projekt und Worktrees finden, soweit der Anbieter sie zuverlässig meldet.

**Q6 · Nebeneinander** — Anbieter können in Baum, Raster, Suche, Work-Reiter, Tickets, Vorlagen und später Automationen gleichzeitig vorkommen.

**Q7 · Erweiterbarkeit** — Zuerst eingebaute Adapter mit gemeinsamer Prüfung. Externe Plugins brauchen später eine eigene Entscheidung über Vertrauen, Verteilung und Versionierung.

**Q8 · Produkt** — Minimap bleibt ein quelloffener Desktop-Arbeitsbereich für Coding-Agenten. Claude-spezifische Funktionen bleiben erhalten.

## Was beim Schließen bleibt

**Q9 · Identität** — Eine stabile Minimap-ID verbindet Namen, Umgebung, Arbeitsordner, Ticket, Art und Anbieterbindung. Anbieter-IDs und Konten bleiben eigene Felder.

**Q10 · Prozessende** — Ein geschlossenes Terminal kann eine fortsetzbare Session hinterlassen. Ein abgeschlossener Auftrag beendet keine Unterhaltung.

**Q11 · Register** — Minimap merkt sich auch Titel, Archivierung, letzte Art, Aktivität und Beziehungen. Anbieter liefern Gespräch und Ausführungszustand.

**Q12 · Erkennen** — Nur nachweisbar zugehörige externe Gespräche automatisch registrieren. Entdeckung startet, übernimmt und unterbricht nichts.

**Q13 · Ein Schreiber** — Eigene aktive Ansicht fokussieren, auch im anderen Fenster. Extern nur belegte Übernahme oder Beobachtung. Ungewisser Besitz sperrt jeden neuen Schreiber.

**Q14 · Beobachten** — Verlauf, Fortschritt, Werkzeuge, Änderungen und offene Fragen anzeigen, soweit belegt. Zur besitzenden Anwendung führen. Eingriffe erfordern nachgewiesene Berechtigung.

**Q15 · Status** — Auftrag (arbeitet, wartet, frei, unbekannt), Laufzeit (startet, läuft, endet, aus, unbekannt), Zugriff (eigen, extern, frei, unklar), Anbieterzustand und Archivierung getrennt halten. Die Oberfläche leitet ein verständliches Statuswort ab.

**Q16 · Aktionen** — Feld schließen entfernt die Ansicht. Unterbrechen beendet den Auftrag. Stoppen beendet die Laufzeit. Fortsetzen öffnet dasselbe Gespräch. Archivieren ordnet lokal. Vergessen entfernt die lokale Zuordnung. Löschen entfernt nach Bestätigung Daten beim Anbieter. Destruktive Aktionen einzeln bestätigen.

**Q17 · Ansichten** — Eine steuernde Ansicht, beliebig viele berechtigte Beobachter. Weitere Terminalansichten erhalten nur Ausgabe oder ein Standbild.

**Q18 · Neustart** — Register und Anordnung laden, Zustand prüfen, belegte laufende Verbindungen wiederherstellen. Gestoppte Gespräche nur ausdrücklich fortsetzen. Keine Nachricht, Werkzeugaktion oder Freigabe wiederholen.

**Q19 · Konten** — Kontobezug von Anfang an speichern, soweit bekannt. Abweichende Identität sperrt Fortsetzen. Mehrere Profile später verwalten.

## Ergänzung aus der Sichtung

**Q135 · Arbeitsbereich** — Die Felder im Workspace folgen der aktuellen App. Ecken bleiben rechtwinklig. Zwischen den Feldern liegt kein Abstand. Der schmale Teiler und die nach innen gezeichnete Markierung des aktiven Feldes bleiben erhalten. Die Rundung der Kacheln in der Übersicht ist davon unabhängig.

**Q138 · Abnahme** — Der Nutzer hat den [Clickdummy](prototype/anbieter/clickdummy.html) am 12. Dezember 2026 im Stand `2cf19405` für die Tickets 05 und 25 abgenommen. Er ist die visuelle Referenz für die Umsetzung. Die [zweite Sichtung](prototype/anbieter/projekt-review.md) dokumentiert die geprüften Abläufe und Grenzen. Die technische Freigabe je Anbieter und Plattform bleibt getrennt.
