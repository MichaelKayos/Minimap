# 135: Entscheidung: Ordnerumzug nach `features/` im Hauptprozess und in der Oberfläche

**What to build:** `docs/review/spec.md`, Abschnitt 2.2, sieht `src/main/features/*` und `src/renderer/src/features/*` vor. Beides gibt es nicht: 51 Dateien liegen flach in `src/main/`, 59 flach in `src/renderer/src/`, und die Regeln für `features` in `eslint.config.js` ruhen. Zu entscheiden ist, ob und wann umgezogen wird.

**Type:** grilling

**Status:** ready-for-agent — entschieden am 9. Dezember 2026: kein Umzug; Umsetzung in Politur 0.4, 0.5 und 2.8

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
- 2026-12-09, **Entscheidung (Luis, in der Befragung zum Plan [Politur](../specs/politur.md)): kein Umzug nach `features/`**, weder im Hauptprozess noch in der Oberfläche. Stattdessen werden die vorhandenen Ordner unter `src/main` Funktionen mit einer Einstiegsdatei, geprüft durch fallow (Politur 2.8). Die Oberfläche bekommt eine geschriebene Ordnerregel (Politur 3.10, Ausblick). Die ruhenden Regeln für `src/main/features/*` entfallen mit Politur 0.4; `docs/review/spec.md` Abschnitt 2.2 wird mit Politur 0.5 als überholt gekennzeichnet. Damit sind die beiden Kriterien abgedeckt; abgehakt werden sie, wenn diese Pakete fertig sind.
