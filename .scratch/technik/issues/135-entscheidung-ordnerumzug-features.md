# 135: Entscheidung: Ordnerumzug nach `features/` im Hauptprozess und in der Oberfläche

**What to build:** `docs/review/spec.md`, Abschnitt 2.2, sieht `src/main/features/*` und `src/renderer/src/features/*` vor. Beides gibt es nicht: 51 Dateien liegen flach in `src/main/`, 59 flach in `src/renderer/src/`, und die Regeln für `features` in `eslint.config.js` ruhen. Zu entscheiden ist, ob und wann umgezogen wird.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Dafür: Die Grenzen werden prüfbar (eine Funktion importiert von einer anderen nur deren `index.ts`); die Ordner sagen, was zusammengehört.
- Dagegen: Rund 110 Dateien und ihre gespiegelten Tests (235 allein in der Oberfläche) ziehen um; jede offene Arbeit kollidiert; `git blame` braucht `--follow`.
- Mittelweg aus dem Review: erst die Schichtbrüche beheben und die Grenzen mit Unterdrückungsliste und fallow-Zonen prüfen; umziehen nur zusammen mit Lint, Bereich für Bereich.
- Wenn ja: Zielordner je Datei als Tabelle, Reihenfolge, und ein Zeitpunkt, an dem keine andere Arbeit offen ist.

## Abnahmekriterien

- [ ] Die Entscheidung steht in `docs/review/spec.md` (Abschnitt 2.2 angepasst) oder als ADR.
- [ ] Folgetickets sind angelegt oder die ruhenden Lint-Regeln entfernt.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
