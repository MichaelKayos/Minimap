---
stage: build
---
# 151: Startzeit vom Prozess bis zur bedienbaren Startseite, im Protokoll

**What to build:** `142` misst nur `minimap.start.first-paint`: vom Beginn des Seitenladens bis zum ersten Bild nach dem Einhängen der Oberfläche (`measureStartup` in `src/renderer/src/performance.ts`, gesetzt in `main.ts`). Die Zahl steht nur als User Timing in der Seite; sie landet nicht im Protokoll, die Zeit vom Prozessstart bis zum Fenster fehlt, und „bedienbar“ misst niemand. Der Entwurf von `142` wollte beides. Nach diesem Ticket schreibt jeder Start eine Zeile ins Protokoll der App mit den Abschnitten bis zur bedienbaren Startseite.

**Type:** task

**Status:** ready-for-agent

**Blocked by:** 147

Bezug: [142](142-nachladen-startzeit-und-budget.md), Kommentar "Abweichung vom Entwurf"; [Review](../../../docs/review/foundation-review.md), Abschnitt 5.2 (O7, Start-Zeitmesser). Plan: [Fundament](../specs/fundament.md), Welle 4 (Nacharbeit).

## Entwurf

- **Abschnitte**, je in Millisekunden ab Start des Hauptprozesses (`process.hrtime` bzw. `performance.timeOrigin` des Hauptprozesses):
  - `ready`: Electron meldet `ready`.
  - `window`: das erste Fenster ist erzeugt.
  - `first-paint`: das erste Bild der Oberfläche (die Messung aus `142`, umgerechnet auf die Zeitachse des Hauptprozesses).
  - `usable`: die Startseite ist bedienbar, also die Liste der Umgebungen geladen und der Fokus gesetzt (bzw. bei einem Fenster mit Umgebung der Baum mit seinen Zeilen). Wo genau „bedienbar“ liegt, legt die Umsetzung fest und schreibt es in den Code-Kommentar.
- **Wohin:** eine Zeile `start` mit diesen Feldern über den Logger, den `147` als Parameter durchreicht (darum blockiert). Der Renderer meldet `first-paint` und `usable` über einen Eintrag im Vertrag (mit Schema nach `125`); der Hauptprozess schreibt die Zeile, sobald `usable` da ist. Nur beim ersten Fenster eines Prozesses.
- Keine Telemetrie, nichts verlässt den Rechner: nur das lokale Protokoll.
- `measureStartup` bleibt als User Timing für Traces.
- Die Messwerte aus `142` (Median von fünf Läufen unter Linux) sind der Vergleich; eine neue Messung mit den Abschnitten kommt unter `## Comments`.

## Abnahmekriterien

- [ ] Nach einem Start steht genau eine Zeile `start` mit `ready`, `window`, `first-paint` und `usable` im Protokoll; ein Test im Hauptprozess prüft das mit Fakes.
- [ ] Der Renderer meldet `first-paint` und `usable` je einmal; ein Komponententest prüft den Zeitpunkt von `usable` (nach dem Laden der Umgebungen).
- [ ] Der neue Eintrag im Vertrag hat ein Schema und steht im Manifest.
- [ ] Werte unter Linux (fünf Läufe, Median) unter `## Comments`.
- [ ] E2E-Stufe `fake` ist grün und findet die Zeile im Protokoll.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `142` (Messung nur bis zum ersten Bild, nicht im Protokoll).
