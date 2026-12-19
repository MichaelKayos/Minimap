---
stage: build
---

# 10: Code-Nachweise, Diff und Zeilenreview anzeigen

**What to build:** Aus verifizierten Laufzeitereignissen ein nachvollziehbares Prüfprotokoll, Quelltext und Änderungen zeigen. Eine geprüfte Fassung markieren und einen konkreten Zeilenbezug in den Composer übernehmen können.

**Type:** task

**Blocked by:** composer/01, 09

**Status:** ready-for-agent

Den vorhandenen Dateivorschau-Rahmen und das [Zeilenziel der Vorschau](../../../src/renderer/src/preview/line-target.ts) nutzen. Die [Code-Arbeit](../code-work.md) erläutert Herkunft, Review und Wiederaufnahme. Der [Clickdummy](../prototype/agent-sessions/clickdummy.html#scene=code-review) zeigt die vorgesehenen Bedienelemente. Zusätzliche Git-Leseoperationen benötigen eine eigene Entscheidung nach [ADR 0016](../../../docs/adr/0016-git-nur-fuer-worktrees.md).

## Abnahmekriterien

- [ ] Ein Fixture mit einem fehlgeschlagenen Test vor der Reparatur und einem erfolgreichen Test danach zeigt beide Läufe getrennt mit Arbeitsordner, Befehl, Ergebnis, bestätigtem Exit-Code und aufklappbarer Ausgabe. Ein abgebrochener, übersprungener oder nicht eindeutig beendeter Test behält eine eigene Anzeige. Eine bloße Agentenaussage erzeugt kein Prüfergebnis.
- [ ] Ein vorgeschlagener Diff ist als Vorschlag gekennzeichnet. Quelltext und beobachteter Diff zeigen den angewandten Stand. Ein Test lehnt einen Vorschlag ab und bestätigt, dass Quelle und Review-Status sich dadurch nicht ändern. Ein Test mit bereits vorhandener Nutzeränderung identifiziert Basis, Herkunft und Umfang des Vergleichs ohne ihr Agenten-Urheberschaft zuzuweisen.
- [ ] Die Ansicht benennt Pfad, Arbeitskopie und Vergleichsbasis. Für unvollständige, abgeschnittene, gelöschte, umbenannte oder binäre Inhalte zeigt sie den Zustand und angebotene Aktionen. Handelt es sich um einen Anbieterpatch, wird seine Herkunft erkennbar. Die Anzeige benötigt für den ersten Slice keinen Git-Befehl außerhalb der bestehenden ADR-Grenze.
- [ ] Quelltext und Diff erhalten Einrückung und Zeilennummern. In schmalen Vorschauen ist horizontaler Bildlauf möglich. Lauf-Updates halten die Leseposition für dieselbe Session, Datei und Ansicht. Beim Öffnen neben dem Chat und beim Schließen in engem Fenster bleibt die Rückkehr zum betroffenen Auftrag per Tastatur möglich.
- [ ] Eine Zeilenaktion fügt einen einzeln entfernbaren Zeilenbezug für angewandten Quelltext oder beobachteten Diff im Composer hinzu. Review-Markierung und Zeilenbezug sind an Pfad, Seite und Dateifassung gebunden. Bei einer Dateirevision wird die frühere Prüfung als veraltet erkannt und eine Zeile lässt sich bewusst neu wählen.

## Comments
- 89377503, 6d084e7a, ca875412, b3a27e23, f2be7001, cb971b7e, b623cb81, 55245686, c108261d, fdda9c50, ec4840bf: gebaut in Welle 5, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
