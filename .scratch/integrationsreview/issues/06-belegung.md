---
stage: verify
---

# 06: Agenten und schreibende Workflow-Schritte je Arbeitskopie abgleichen

**What to build:** Direkte Agenten-PTYs bis Exit und schreibende lokale Schritte in die gemeinsame Belegungsprüfung aufnehmen.

**Type:** task

**Blocked by:** 01

**Status:** resolved

[IR-06](../specs/befunde.md) · P1 · Worktrees · Integrationslücke · 3–5 PT · Sicherheit mittel bis hoch · Vor Merge ja

## Auswirkung

Verschiedene Aufträge können gleichzeitig denselben Checkout ändern, ohne dass der zweite Nutzer den Konflikt sieht.

## Ziel

Direkte Agenten-PTYs bis Exit und schreibende lokale Schritte in die gemeinsame Belegungsprüfung aufnehmen.

## Schritte zum Nachstellen

Im selben Hauptordner nativen Schreiber und BPMN-Befehl mit workspace oder direkten Codex-Agenten in beiden Reihenfolgen anfordern. Statischer Kontrollfluss, keine beobachtete Dateikollision.

src/main/app/workflow-actors.ts:74–87, ipc/routes/start-direct.ts:41–84, git/worktree-use.ts:23–35, app/native-lifecycle.ts:103–112 und git/native-folders.ts:43–60. Shell-Belegung schützt Aufräumen. Eine eigene UUID schützt keinen Ordner.

## Abnahmekriterien

- [x] Gleicher physischer Checkout einschließlich Alias meldet vor der zweiten Wirkung den Konflikt. Unbeaufsichtigt wird zurückgestellt.
- [x] Getrennte Worktrees und normale interaktive Shells bleiben möglich. Nach bestätigtem Ende wird genau einmal freigegeben.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Abhängigkeit gemäß Tracker. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Erster Lauf von `npm run check` abgebrochen (Exit 2). Der Registertest war während des Lint-Laufs nach `tests/unit/main/app/` verschoben worden. Ausgabe von ESLint 10.16.0 (Pfad gekürzt) `Error: ENOENT: no such file or directory, open '…\tests\unit\main\ipc\routes\handoff-terminal.test.ts'`. Gesamtlauf mit endgültiger Dateiliste neu gestartet.

14.12.2026 · Zweiter Lauf von `npm run check` (Exit 1) nach 12.641 bestandenen Tests bei `fallow health` gestoppt. Ausgabe `src/main/ipc/routes/new-session.ts:131 reserveManual` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` (CRAP 42,0 bei 0 % Abdeckung). Drei Routentests für Belegung, Umgebungswechsel und Widerruf ergänzt.

14.12.2026 · `npm run check` und `npm run quality:change -- --base b43da6fbf` bestanden. [Umsetzung, Regressionstests und verbleibende Grenzen](../specs/welle-b-pruefung.md). Zur gemeinsamen Prüfung vorgelegt.

14.12.2026 · Nachprüfung · Fortsetzen, Rückfrage im Fenster, sofortige Übernahme kurzer Starts und wiederholbarer Workflow-Schritt geprüft. [Gegenproben und Grenzen](../specs/welle-b-nachpruefung.md). Erster Korrekturlauf von `npm run check` (Exit 1) nach 12.661 bestandenen Tests bei `fallow health`. Ausgabe `tests/unit/main/app/resume-writer.test.ts:86 <arrow>` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Erwartungswerte in einer Tabelle zusammengefasst (`c8c155eb5`). Änderungsprüfung bestanden. Zur erneuten Abnahme offen.

14.12.2026 · Erneuter Gesamtlauf auf `b78e8dae9` unter Windows bestanden. `npm run check` meldete null Funktionen über der Schwelle, die simulierte Electron-Stufe 234 bestandene Fälle und einen übersprungenen Linux-Fall. Anschließend wurden in zwei Tests die Pfadregeln an das Betriebssystem des Testverzeichnisses gebunden. [Prüfprotokoll](../specs/welle-b-nachpruefung.md).

14.12.2026 · Manueller und automatischer Start, Fortsetzen und beide Workflow-Wege geben bei ungewisser Annahme nicht vorzeitig frei. Ohne kurze ID bleibt die Arbeitskopie bis zum App-Ende gesperrt.

Fehlgeschlagene Läufe von `npm run check` während der Integration:

- Lint, Exit 1 · `tests/e2e/fake/30-autopilot-start.e2e.mjs:102:27: error eslint(no-empty-pattern): Empty object binding pattern`. Auf `test.info()` umgestellt.
- Qualität, Exit 1 · `tests/unit/main/adapters/codex/ownership.test.ts:6 → src/main/sessions/index.ts (test-adapters → main)`. Den Registry-Fall in die App-Tests verschoben.

Danach bestanden `npm run check`, `npm run quality:change -- --base abb81a62a` und alle 19 GitHub-Prüfungen auf `ff2e04914`. [Protokoll, Erstläufe und Grenzen](../specs/welle-c-pruefung.md). Zur gemeinsamen Abnahme offen.

14.12.2026 · Nachweis eines vorherigen nativen Schreibers über die physische Arbeitskopie ergänzt. Bekannte Startverweigerungen geben frei, ungeklärte Annahmen bleiben geschützt. [Nachweise und Grenzen](../specs/abschluss-b-c.md). Erneut zur Abnahme vorgelegt.

Erster Gesamtlauf von `npm run check` (Exit 1) nach 12.722 bestandenen Tests bei `fallow health`. Ausgabe `src/main/adapters/platform/claude-print-process.ts:261 port.on("message")` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Die erste Änderungsprüfung mit dieser Abdeckung meldete `30.0 ! CRAP (0% tested)`. Der neue Test `windows-print-worker.test.ts` übt den Rückkanal des Workers mit einem echten Kindprozess aus. Danach bestanden `npm run check` und beide Änderungsprüfungen.

14.12.2026 · Nach unabhängiger Prüfung auf `a59cd3420` und ausdrücklicher Abnahme geschlossen. Die Belegung für direkte Agenten-PTYs und schreibende Workflow-Schritte gilt bis zum bestätigten Ende. Eine manuelle Ausnahme wurde nicht auf den Autopiloten übertragen. Die fehlende Belegungswarnung der Git-Leiste aus PR #56 bleibt ein eigener Befund (I4). [Nachweise](../specs/abschluss-b-c.md).
