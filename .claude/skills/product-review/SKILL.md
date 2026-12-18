---
name: product-review
description: Review an implemented Minimap feature from multiple product perspectives with independent subagents, then improve, polish and verify the experience. Use for feature-wide product reviews, UX and reliability passes, or “Produktreview mit Feinschliff”. Respect review-only requests. For whole-repository architecture use foundation-review, for pre-build discovery use feature-discovery-research.
---

# Produktreview und Feinschliff

Aufruf: `/product-review native-agent-sessions` oder `/product-review <Bereich> --review-only`. Der Nutzer kann einen Einstieg, eine Zielgruppe, ein Ticket oder einen Vergleichsstand ergänzen. Im reinen Review bleiben Quelltext und Tickets unverändert. Bei einem ausdrücklichen Auftrag zur Verbesserung oder beim normalen Aufruf dieses Skills folgen Umsetzung und Nachprüfung.

## Gegenstand bestimmen

1. Im Worktree des Features Branch, HEAD, Vergleichsbasis und lokale Änderungen feststellen. Den Zielbereich aus dem Auftrag und `.scratch/<Bereich>/` ableiten. Bei mehreren plausiblen Zielen einmal konkret nachfragen. Bereits entschiedene Punkte aus der Sitzung übernehmen. Fremde Arbeit schützen.
2. `CLAUDE.md`, `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`, `docs/architecture.md` sowie Spezifikation, Tickets, Clickdummy und vorhandene Prüfergebnisse des Bereichs lesen, soweit vorhanden. Den tatsächlichen Einstieg in der App finden. Abweichungen zwischen Demo, Fake, App und ausgeliefertem Paket festhalten.
3. Den genannten Nutzerfokus in getrennte Prüfstrecken übersetzen. Beispiel: Die Session-Art vor dem Start wählen und zwischen bereits laufenden Sessions wechseln sind zwei Abläufe. Pro Strecke Einstieg, Erfolg und einen Fehler- oder Wiederaufnahmefall formulieren. Messbare Ziele wählen, etwa „Ein erneuter Versuch bewirkt genau eine Aktion im gewählten Ordner“. Vor parallelen Arbeiten freien Speicher und logische Kerne nach `AGENTS.md` messen. Bei knappen Ressourcen sequenziell prüfen.

## Unabhängig prüfen

Unabhängige, zunächst nur lesende Subagents parallel einsetzen. Jeder erhält denselben Stand, Nutzerauftrag, relevanten Produktkontext und seinen Prüfauftrag. Eigene Vermutungen erst nach den unabhängigen Rückmeldungen teilen. Bei wenig Plätzen Perspektiven bündeln oder in mehreren Runden arbeiten. Fehlende Delegationsmöglichkeiten benennen und die Perspektiven einzeln prüfen.

| Perspektive | Beobachtbare Fragen |
| --- | --- |
| Produktnutzen und Einstieg | Erreichen neue und wiederkehrende Nutzer ihr Ziel? Sind Einrichtung, Voraussetzungen, Kosten, Leerzustände, Abbruch und der nächste Schritt verständlich? |
| Erfahrene Nutzer und Integration | Bleiben bestehende Arbeitsweisen, Defaults, Tastenkürzel, Wechsel, mehrere Fenster und alte Daten brauchbar? Sind zeitkritische Aktionen nachvollziehbar und reversibel? |
| Oberfläche und Barrierefreiheit | Stimmen Hierarchie, Dichte, Fokus, Statuswörter, Tastatur, Screenreader-Semantik, Bewegung, Kontrast, lange Texte und deutsche sowie englische Beschriftungen? |
| Vertrauen und Daten | Was verlässt den Rechner und wann? Welche Identität, Rechte, Ziele und Einwilligungen gelten? Was sieht der Nutzer vor und nach einer folgenreichen Aktion? |
| Zuverlässigkeit und Betrieb | Was passiert bei langsamen Antworten, Doppelklick, veralteten Ereignissen, Unterbrechung, Neustart, großen Datenmengen und fehlenden Abhängigkeiten? Welche Plattformen sind belegt? |
| Qualität und Auslieferung | Welche Abnahmekriterien sind nachgewiesen? Wo übertreibt die Oberfläche Fähigkeiten? Welche Regressionen, Wartungsrisiken, Diagnose- oder Testlücken bleiben? |

Je Befund verlangen: konkreter Nutzer und Auslöser, beobachtete Folge, erwartetes Verhalten, Beleg mit Datei und Zeile oder reproduzierbarem Ablauf, Schweregrad und kleinste wirksame Korrektur. Beobachtung, Schlussfolgerung und offene Frage auseinanderhalten. Keine erfundenen Nutzeraussagen oder Erfolgsquoten.

## Selbst ausprobieren und priorisieren

Bei UI-Arbeit Impeccable für Kritik und Politur verwenden, sofern verfügbar. Die gerenderte App gegen das Referenzdesign prüfen. Den normalen Einstieg und mindestens eine Störung selbst durchspielen. Vorher-Bilder im lokalen Artefaktordner sichern, bei 1280 und 1030 Pixeln sowie in einer realistischen schmalen Teilansicht. Mit Tastatur und Maus, langen Inhalten, beiden Sprachen und relevantem Lade-, Fehler- und Leerzustand prüfen. Für reproduzierbare Abläufe `tests/web/` und `npm run dev:web` nutzen. Für IPC, Start und Lebenszyklus den Electron-Pfad prüfen. Live-Konten, externe Aktionen und echte Nutzerdaten nur im autorisierten Umfang einsetzen.

Auch bei `--review-only` sind lokale Testbuilds und Screenshots in ignorierten Artefaktordnern möglich. Bei ausdrücklich statischer Prüfung nur lesen und Laufzeitverhalten als ungeprüft kennzeichnen.

Gleiche Ursachen zusammenführen. P0 bedeutet Datenverlust, ungewollte Ausführung oder schwere Sicherheitsfolge. P1 blockiert eine Kernaufgabe oder führt zum falschen Ergebnis. P2 betrifft Verständlichkeit, Reibung oder visuelle Details. Den Weg vom Einstieg bis zur Wirkung nachverfolgen. Bei widersprüchlichen Befunden anhand derselben Ausgangsdaten reproduzieren. Vor jedem Abschluss HEAD, gestagte und ungestagte Änderungen sowie neue Dateien gegen den Ausgangsstand prüfen. Bei parallelen Änderungen betroffene Strecken erneut prüfen. Im Review-Modus hier mit dem Befundbericht abschließen.

## Verbessern und nachprüfen

- P0 und P1 zuerst beheben, anschließend zusammenhängende P2-Punkte polieren. Vor einer Änderung die betroffene Regression nachstellen. Bei parallelen Schreibern pro Datei genau einen Verantwortlichen festlegen. Bereichsübergreifende Produktentscheidungen und neue Berechtigungen separat klären. Unbestätigte Fähigkeiten gesperrt lassen.
- Bestehende Komponenten, Tokens, Vertragsgrenzen und i18n-Kataloge nutzen. Fehlermeldungen mit sinnvoller Abhilfe, stabile Fokus- und Leseposition sowie Rückmeldung bei laufender Arbeit vor bloßer Dekoration priorisieren.
- Gezielte Tests und den zuvor fehlgeschlagenen Ablauf wiederholen. Nachher-Bilder mit denselben Daten und Abmessungen vergleichen. Eine unabhängige Gegenprüfung auf verbleibende schwere Fehler und Nebenwirkungen durchführen. Für integrierte Änderungen `npm run check:fast` und betroffene Tests explizit ausführen. Für UI die passenden Playwright-Fälle, für Electron `npm run build:e2e` und die passende Fake-Stufe verwenden. Vor Änderungen an Abnahmekriterien die vollständigen Prüfregeln aus `docs/agents/issue-tracker.md` anwenden.
- Fehlgeschlagene Läufe mit Ursache und isolierter Wiederholung ausweisen. Gleiche Fehler auf der Basis prüfen, bevor sie als vorbestehend gelten. Einen erfolgreichen Einzeltest getrennt vom Gesamtergebnis berichten. Keine Tests abschwächen. Keine automatischen Wiederholungen von Live-Aktionen mit unbekanntem Ausgang.

## Übergabe

Kurz über den erreichten Produktstand berichten. Für die wichtigsten Befunde jeweils Nutzerfolge, Änderung und Prüfnachweis nennen. Offene Risiken nach Schweregrad und noch ausstehende Plattform- oder Kontoprüfungen angeben. Branch, Worktree und relevante Dateien verlinken. Nur auf Wunsch einen separaten Bericht, Tickets, Commits oder eine Veröffentlichung erstellen.
