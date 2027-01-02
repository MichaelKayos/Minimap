---
stage: verify
---

# 06: Zwei Lehren aus dem Betrieb in die Anleitungen

**What to build:** Die Anleitungen nennen den vorinstallierten Browser in Cloud-Sessions, und Tickets, die einen alten Weg ablösen, fragen nach dem, was dabei verloren gehen könnte.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D5 · Improvement Backlog Nr. 14 und 16

**Anlass:** In Cloud-Sessions fand das Playwright des Projekts seinen Browser nicht; das kostete beim Clickdummy Suchzeit, und ein Browser-Rauchtest lief ins Leere. Bei agents/77 hätten Projektagenten beim Umschalten Rolle, Modell und Rechte verloren; das fiel erst vor der Übernahme auf.

**Wo:** `docs/howto/clickdummy.md`, `docs/electron-testing.md` (`npm run test:web`), `.claude/skills/slice-tickets/SKILL.md` Schritt 2.

**Grenzen:** Je Stelle ein bis zwei Sätze. Keine Prüfung wird weicher.

## Abnahmekriterien

- [x] Beide Anleitungen nennen den vorinstallierten Browser für Cloud-Sessions von Claude Code und sagen, wie man den Pfad übergibt.
  - Prüfung: review · In einer Cloud-Session nach der Anleitung ein Bild vom Clickdummy gemacht · manual
  - Beleg: befehl · Befehl aus docs/howto/clickdummy.md wörtlich ausgeführt, Bild vom Clickdummy hotkeys-anzeigen/uebersicht entstanden · 50f43a49fc
  - Beleg: befehl · MINIMAP_WEB_CHROMIUM mit chromium_headless_shell, Projekt chromium, Dateien clickdummy-static und smoke: 12 von 12 bestanden; ohne die Variable starten die Fälle nicht · 50f43a49fc
- [x] `slice-tickets` verlangt für ein Ticket, das einen alten Weg ablöst, ein Kriterium: Was der alte Weg konnte, kann der neue auch, oder der Wegfall ist entschieden.
  - Prüfung: review · Lesen des Skills · manual
  - Beleg: commit · Schritt 2 „Write“ · 50f43a49fc

## Comments

- 2026-12-28: Gebaut vom Product Owner des Delivery Systems, der Nutzer hat es erlaubt. Eine unabhängige Prüfung steht aus.
- Abweichung vom Ticket: Ein Satz in der Anleitung genügte nicht. Das Projekt verlangt Chromium in Fassung 1255, vorinstalliert ist 1243, und `test:web` hatte keinen Weg, einen Pfad anzunehmen. Darum gibt es in `tests/web/playwright.config.mjs` die Variable `MINIMAP_WEB_CHROMIUM`; ohne sie ändert sich nichts. Für den Rauchtest passt `/opt/pw-browsers/chromium_headless_shell`: Mit dem vollen Chromium meldeten sieben Fälle ein 404 in der Konsole, vermutlich das Seitensymbol.
- `impeccable shot` startet in der Cloud mit keinem der beiden Browser, weil es dort als root läuft. Die Anleitung nennt deshalb einen Befehl mit dem Playwright des Projekts.
- Nicht gefahren: die übrigen Dateien des Rauchtests, WebKit, Windows und macOS.
- 2026-12-28: Die CI fand auf 6a3f938585 einen Typfehler in `tests/web/playwright.config.mjs` (`executablePath` ohne Wert). Behoben; vorher nachgestellt, danach ist die Typprüfung von `tsconfig.scripts.json` ohne Fehler, `clickdummy-static` mit dem Browser der Cloud 5 von 5. Dazu der Hinweis aus der unabhängigen Prüfung zum Schrägstrich im Zustand.
