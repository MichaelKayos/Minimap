# 09: Eine kaputte Einstellungsdatei wird ohne Spur ersetzt

**Früher:** `reliability/04`, davor `technik/96`

**What to build:** Ist `settings.json` (oder eine andere Datei der App-Daten) kein gültiges JSON, liest die App sie als leer. Die nächste Änderung einer Einstellung schreibt eine Datei, die nur diesen einen Schlüssel enthält: Alle anderen Einstellungen sind weg, ohne Sicherung und ohne Zeile im Protokoll.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.4. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Ist `settings.json` (oder eine andere Datei der App-Daten) kein gültiges JSON, liest die App sie als leer. Die nächste Änderung einer Einstellung schreibt eine Datei, die nur diesen einen Schlüssel enthält: Alle anderen Einstellungen sind weg, ohne Sicherung und ohne Zeile im Protokoll.

## Was passieren sollte

Die kaputte Datei bleibt als Sicherung erhalten, das Protokoll nennt sie, und die App arbeitet mit Standardwerten weiter.

## Schritte zum Nachstellen

1. `settings.json` im Ordner der App-Daten mit `{` überschreiben.
2. Minimap starten und die Sprache umstellen.
3. `settings.json` enthält nur noch `language`.

## Entwurf

- `src/main/adapters/app-data/json-file.ts:21-25` gibt bei ungültigem JSON `undefined` zurück; `setKey` (`adapters/app-data/index.ts:15-21`) schreibt dann nur den eigenen Schlüssel. Ein Test hält das heute als gewollt fest (`index.test.ts:64,83`).
- Vor dem ersten Schreiben über eine unlesbare Datei: nach `<name>.corrupt-<Zeitstempel>` umbenennen und mit dem Logger melden. Dasselbe für `window-state-store.ts:12-19`, das einen Lesefehler zu `{}` macht.
- Ein Schlüssel `version` (heute `1`) in jeder Datei der App-Daten; eine Datei mit neuerer Version wird gelesen, aber nicht überschrieben.
- `update(file, fn)` im Port `AppData`: lesen, ändern, ersetzen in einem Aufruf. Die drei Stellen, die heute außerhalb des Ports lesen, mischen und `replace` rufen, nutzen es: `window-state-store.ts:32`, `recent-environments.ts:36-57`, `sessions/started-from.ts:59`.
- `appFile(name: string)` nimmt nur noch die Namen aus `APP_FILES`.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch: Nach `setKey` auf eine kaputte Datei gibt es `*.corrupt-*` mit dem alten Inhalt und eine Zeile im Protokoll.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [x] Test: Eine Datei mit neuerer `version` bleibt unverändert.
- [x] Die drei zusammengesetzten Schreiber rufen `update`; `replace` hat außerhalb des Adapters keinen Aufrufer mehr, der vorher liest.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.4.
- 2026-12-08, umgesetzt (Linux). Abweichungen vom Entwurf:
  - `version` wird nicht in die Dateien geschrieben: `environments.json` ist eine Liste, die übrigen sind nach Pfaden oder Session-IDs geschlüsselt. Ein Schreiben würde Formate und Tests ändern. Gelesen wird `version` bereits: Eine Datei mit `version` > 1 bleibt bei `setKey` und `update` unverändert (Zeile `app-data.newer-version` im Protokoll). Das Schreiben von `version: 1` fehlt noch.
  - `appFile(name)` nimmt weiterhin jeden String: `diagnostics`, die Vorlagenordner und Tests nutzen es für Ordner. Das Verengen auf `APP_FILES` braucht eine eigene Funktion für Ordner.
  - `createAppData(pathOf, log?)`: Der Logger ist ein optionaler zweiter Parameter; `compose.ts` übergibt ihn. Die Sicherung heißt `<name>.corrupt-<ISO-Zeit mit - statt : und .>`.
  - `window-state-store.ts` liest in `windowStateOf` weiter über `read` (Lesefehler zu `{}`), nur das Schreiben läuft über `update`. `replace` ist aus dem Port entfernt.
  - `started-from.ts`: `add` ersetzt über `update` den Inhalt aus dem Speicher des Prozesses, mischt aber nicht neu mit der Datei.
  - Die Tests zum Fehler entstanden nach der Behebung, nicht davor.
  - Der erste `npm run check` wurde wegen Speichermangels beendet; der spätere Lauf ist grün (siehe unten).
- 2026-12-08, nach dem Rebase auf `feature/fundament` (8c117ee) lief `npm run check` als ganzer Lauf grün (Exit 0; fallow meldet nur). Offen bleibt das Kriterium zu den Schritten zum Nachstellen: Es braucht die gestartete App (manuell oder E2E) und wurde hier nur durch den Test in `tests/unit/main/adapters/app-data/index.test.ts` nachgestellt. Darum bleibt die Stufe auf `build`.
- 2026-12-08, Review: Commit 355daeb geprüft. Die angekreuzten Kriterien halten: Die Tests in `tests/unit/main/adapters/app-data/index.test.ts` (Sicherung `settings.json.corrupt-*` mit altem Inhalt und Zeile `app-data.corrupt` nach `setKey` und `update`; Datei mit `version: 2` bleibt bei `setKey` und `update` unverändert) laufen durch; `window-state-store.ts`, `recent-environments.ts` und `sessions/started-from.ts` schreiben über `update`, `replace` ist aus dem Port entfernt und hat keinen Aufrufer mehr; `npm run check` lief grün (Exit 0, fallow nur berichtend). Keine neuen eslint-disable-, fallow-ignore- oder Suppressions-Einträge, keine geschwächten Tests (der alte Test, der das Verhalten als gewollt festhielt, ist gezielt ersetzt). Offen bleibt nur das Kriterium „Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf“: Es braucht die gestartete App (manuell: `settings.json` mit `{` überschreiben, Minimap starten, Sprache umstellen, dann `settings.json.corrupt-*` und die Protokollzeile prüfen) oder einen E2E-Test dafür. Die Datei hat kein Frontmatter, also auch kein `stage`; es bleibt unverändert.
