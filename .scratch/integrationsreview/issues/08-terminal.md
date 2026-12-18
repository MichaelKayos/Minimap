---
stage: verify
---

# 08: Erlaubte Übergabe aus dem Chat ins Terminal ermöglichen

**What to build:** Eine angebotene Terminalübergabe scheitert selbst bei erlaubtem Ziel.

**Type:** bug

**Status:** resolved

[IR-08](../specs/befunde.md) · P1 · Chat und Anbieter · Fehler · 1–2 PT · Sicherheit hoch · Vor Merge ja

## Was passiert

Eine angebotene Terminalübergabe scheitert selbst bei erlaubtem Ziel.

## Was passieren sollte

Quellbindung und terminalgerechte Zielprüfung trennen. Beide bei Bestätigung wiederholen.

## Schritte zum Nachstellen

Ein erlaubtes Terminalziel mit ausgewählter Antwort vorbereiten. Probe E liefert false trotz positiver Richtlinie. Der Web-Ersatz zeigt die Vorschau.

src/main/app/compose.ts:293–294, app/native-lifecycle.ts:52–58, app/provider-registry.ts:30–37, sessions/native-sessions.ts:409–410 und sessions/native-handoff.ts:70–84,147–148. Die Zielprüfung verlangt immer native.

## Abnahmekriterien

- [x] Ein Regressionstest reproduziert den Fehler vor der Korrektur. Danach bestehen Test und Nachstellfolge.
- [x] Mit echtem Register und lokalen Adaptern funktionieren erlaubte Terminalziele und native Ziele. Vor Bestätigung null Starts, danach genau einer.
- [x] Widerruf an Quelle oder Ziel, falscher Ordner und unklarer Start führen zu keiner automatischen Wiederholung.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Erster Lauf von `npm run check` abgebrochen (Exit 2). Der Registertest war während des Lint-Laufs nach `tests/unit/main/app/` verschoben worden. Ausgabe von ESLint 10.16.0 (Pfad gekürzt) `Error: ENOENT: no such file or directory, open '…\tests\unit\main\ipc\routes\handoff-terminal.test.ts'`. Gesamtlauf mit endgültiger Dateiliste neu gestartet.

14.12.2026 · Zweiter Lauf von `npm run check` (Exit 1) nach 12.641 bestandenen Tests bei `fallow health` gestoppt. Ausgabe `src/main/ipc/routes/new-session.ts:131 reserveManual` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` (CRAP 42,0 bei 0 % Abdeckung). Drei Routentests für Belegung, Umgebungswechsel und Widerruf ergänzt.

14.12.2026 · `npm run check` und `npm run quality:change -- --base b43da6fbf` bestanden. [Umsetzung, Regressionstests und verbleibende Grenzen](../specs/welle-b-pruefung.md). Zur gemeinsamen Prüfung vorgelegt.

14.12.2026 · Nachprüfung · Die Reservierung bleibt bei ungeklärter voller ID bestehen. Eine gestartete direkte PTY kann eine einmalige Zustimmung erlauben. [Gegenproben und Grenzen](../specs/welle-b-nachpruefung.md). Erster Korrekturlauf von `npm run check` (Exit 1) nach 12.661 bestandenen Tests bei `fallow health`. Ausgabe `tests/unit/main/app/resume-writer.test.ts:86 <arrow>` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Erwartungswerte in einer Tabelle zusammengefasst (`c8c155eb5`). Änderungsprüfung bestanden. Zur erneuten Abnahme offen.

14.12.2026 · Erneuter Gesamtlauf auf `b78e8dae9` unter Windows bestanden. `npm run check` meldete null Funktionen über der Schwelle, die simulierte Electron-Stufe 234 bestandene Fälle und einen übersprungenen Linux-Fall. Anschließend wurden in zwei Tests die Pfadregeln an das Betriebssystem des Testverzeichnisses gebunden. [Prüfprotokoll](../specs/welle-b-nachpruefung.md).

14.12.2026 · Gleichwertige Windows-Pfade geben die Reservierung frei, unbekannte Ausgänge halten sie. Echte Anbieter bleiben außerhalb der synthetischen Prüfung.

Fehlgeschlagene Läufe von `npm run check` während der Integration:

- Lint, Exit 1 · `tests/e2e/fake/30-autopilot-start.e2e.mjs:102:27: error eslint(no-empty-pattern): Empty object binding pattern`. Auf `test.info()` umgestellt.
- Qualität, Exit 1 · `tests/unit/main/adapters/codex/ownership.test.ts:6 → src/main/sessions/index.ts (test-adapters → main)`. Den Registry-Fall in die App-Tests verschoben.

Danach bestanden `npm run check`, `npm run quality:change -- --base abb81a62a` und alle 19 GitHub-Prüfungen auf `ff2e04914`. [Protokoll, Erstläufe und Grenzen](../specs/welle-c-pruefung.md). Zur gemeinsamen Abnahme offen.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung auf `0e53c159d` geschlossen. Übergabe, plattformgerechter Ordnervergleich und Halten bei ungewisser Annahme abgenommen. Der übergreifende Schutz nach Neustart bleibt IR-06. [Abnahmegrundlage](../specs/welle-c-pruefung.md).
