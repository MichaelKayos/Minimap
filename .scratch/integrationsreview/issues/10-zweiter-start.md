---
stage: verify
---

# 10: Automatischen zweiten Start unter macOS und Windows klären

**What to build:** Fensterschluss, Reservierungsende und Startgrund getrennt beobachten. Testisolation von echtem Wiederanlauf unterscheiden.

**Type:** research

**Status:** resolved

[IR-10](../specs/befunde.md) · P1 · QA und Autopilot · Fehler im Prüflauf · 1–3 PT · Sicherheit hoch für Ausfall, Ursache offen · Vor Merge ja

## Auswirkung

Zwei CI-Läufe erreichen die Prüfung der automatischen Herkunft gar nicht.

## Ziel

Fensterschluss, Reservierungsende und Startgrund getrennt beobachten. Testisolation von echtem Wiederanlauf unterscheiden.

## Schritte zum Nachstellen

Beide Tests aus fake/30 direkt hintereinander auf macOS ausführen. Beim zweiten Start erscheint start-failed anstelle der Session-ID.

tests/e2e/fake/30-autopilot-start.e2e.mjs:64–69,89–123 verwendet dieselbe ID und denselben Worktree. Die Konsolidierung ergänzt startPage. Die Meldung zur Kurz-ID allein beweist keine Ursache.

## Abnahmekriterien

- [x] Mit identischer sowie frischer ID die Abfolge je zehnmal unter macOS und Windows prüfen. Kein Start vor Freigabe und genau eine Kachel danach.
- [x] Der ursprüngliche Test samt Herkunftswort bleibt aktiv. Vollständiger betroffener Abschnitt besteht ohne Retry.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Je zehn Durchgänge der ursprünglichen Fälle und der beiden Gegenproben auf Windows und macOS. Kein Start bei laufendem Vorgänger, unabhängige Kopie frei, nach Freigabe eine Session mit Herkunftswort. Historischer Auslöser auf macOS nicht eindeutig rückverfolgbar.

Fehlgeschlagene Läufe von `npm run check` während der Integration:

- Lint, Exit 1 · `tests/e2e/fake/30-autopilot-start.e2e.mjs:102:27: error eslint(no-empty-pattern): Empty object binding pattern`. Auf `test.info()` umgestellt.
- Qualität, Exit 1 · `tests/unit/main/adapters/codex/ownership.test.ts:6 → src/main/sessions/index.ts (test-adapters → main)`. Den Registry-Fall in die App-Tests verschoben.

Danach bestanden `npm run check`, `npm run quality:change -- --base abb81a62a` und alle 19 GitHub-Prüfungen auf `ff2e04914`. [Protokoll, Erstläufe und Grenzen](../specs/welle-c-pruefung.md). Zur gemeinsamen Abnahme offen.

14.12.2026 · Tatsächliche Starts im zweiten Worktree und Aufräumen im Fehlerfall ergänzt. Sechs Fälle je zehnmal mit frischen Profilen auf macOS und Windows bestanden. [Nachweise und Grenzen](../specs/abschluss-b-c.md). Erneut zur Abnahme vorgelegt.

Erster Gesamtlauf von `npm run check` (Exit 1) nach 12.722 bestandenen Tests bei `fallow health`. Ausgabe `src/main/adapters/platform/claude-print-process.ts:261 port.on("message")` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Die erste Änderungsprüfung mit dieser Abdeckung meldete `30.0 ! CRAP (0% tested)`. Der neue Test `windows-print-worker.test.ts` übt den Rückkanal des Workers mit einem echten Kindprozess aus. Danach bestanden `npm run check` und beide Änderungsprüfungen.

14.12.2026 · Nach unabhängiger Prüfung auf `a59cd3420` und ausdrücklicher Abnahme geschlossen. Unter Windows bestanden alle sechs Fälle in zehn Durchgängen ohne Wiederholung eines Fehlers, einschließlich gleicher und frischer ID sowie der Herkunft „automatisch“. Die [früheren Messreihen für macOS und Windows](../specs/abschluss-b-c.md) betreffen unveränderte Startpfade. Die historische Ursache bleibt ungewiss. Die macOS-Freigabe des Gesamtstands steht getrennt aus.
