---
stage: verify
---

# 75: Unerwartete Fehler des Hauptprozesses lassen die Journey scheitern

**What to build:** Ein Fehler im Protokoll des Hauptprozesses (und ein Konsolenfehler im Renderer) während einer Journey lässt sie scheitern, außer die Journey erwartet ihn ausdrücklich.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 5. Das Protokoll des Flake-Laufs 50009872152 (Linux) enthält 419 Zeilen `[main:error]` bei grünen Fällen, etwa „Session anhängen … Keine kurze ID für 00000000-0000-4000-8000-000000000009“, dazu `404` im Renderer.

## Abnahmekriterien

- [x] Gezählt und unter `## Comments` aufgeteilt: welche Fehler heute in einem grünen Lauf auftreten, welche Journeys sie auslösen, welche gewollt sind.
  - Prüfung: review · Liste aus einem ganzen Lauf · manual
- [x] Ungewollte Fehler sind behoben oder haben ein Ticket.
  - Prüfung: standard · manual
- [x] Das Gerüst sammelt die Fehler je Fall; eine Journey erwartet einen Fehler mit einer Hilfe (etwa `expectMainError(operation, muster)`), sonst scheitert sie mit der Meldung.
  - Prüfung: standard · ein Fall mit ungewolltem Fehler wird rot, einer mit erwartetem bleibt grün · manual
- [x] `docs/e2e-teststrategie.md` („Laufzeit und Stabilität“) und das Rezept `docs/howto/e2e-journey.md` nennen die Regel.
  - Prüfung: review · manual

## Comments

- 2026-12-18, Aufstellung (Welle 3, PR #108), Flake-Lauf 50009872152, 5 Durchgänge, Zahlen Linux (macOS/Windows):
  - „Session anhängen: Keine kurze ID“ 367 (395/310): vor allem `raster-zwanzig-kacheln`, `raster-anhaengen`, `terminal-flut`, `weniger-bewegung`, dazu etwa 25 Jobs je einmal: ungewollt, Artefakt des Gerüsts (`nordlicht.mjs` lud das Fenster vor dem Zurücksetzen der Sessions neu), behoben; die Reste nach dem Gesamtreview in `protokoll-und-diagnose`, Job 09 und `beenden-waehrend-sessions-laufen` ebenfalls. Die Stufe der Meldung in der App: sessions/64.
  - CSP `webrtc` 70: auf `main` behoben. 404 `package.json` 20 (`oberflaeche-abgeschottet`): gewollt. 404 im Studio 22 (Job 17): Aufräumen unter lebenden Gästen, nicht gezählt, testarchitektur/77. CSP-Sperren der Vorschau je 15 (`fremde-inhalte-ansehen`): gewollt. `spawn claude ENOENT` 11 (`claude-code-nachinstallieren` u. a.): gewollt. Papierkorb 10 + 5 (`dateien-loeschen`): gewollt. Proben und Absturz je 5 (`protokoll-und-diagnose`): gewollt. Erweiterungs-Host „Code 3“ (neu aus `main`): gewollt.
  - Ungewollt mit Ticket: „Lesen von …: missing“ (macOS) dateien/91; ConPTY resize (Windows) terminal/81; „Fenster laden ERR_FAILED“ (Linux) app-rahmen/82; Ausgaben außerhalb des Loggers testarchitektur/77.
  - Regel: `tests/e2e/support/logged-errors.mjs` (`expectMainError`, `expectRendererError`, `allowMainError` mit Grund und Ticket), Logik `scripts/lib/e2e-log-errors.mjs`, Tests `tests/unit/scripts/e2e-log-errors.test.ts`. In der CI wirksam: Lauf 50265201068 machte sieben Fälle mit unerwarteten Fehlern rot.
- 2026-12-18, abgehakt: Kriterien 1, 2, 3, 4 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Alle Kriterien erfüllt, in die Prüfspalte.
