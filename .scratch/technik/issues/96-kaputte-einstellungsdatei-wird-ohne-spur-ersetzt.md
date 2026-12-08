# 96: Eine kaputte Einstellungsdatei wird ohne Spur ersetzt

**What to build:** Ist `settings.json` (oder eine andere Datei der App-Daten) kein gültiges JSON, liest die App sie als leer. Die nächste Änderung einer Einstellung schreibt eine Datei, die nur diesen einen Schlüssel enthält: Alle anderen Einstellungen sind weg, ohne Sicherung und ohne Zeile im Protokoll.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.4. Plan: [Fundament](../specs/fundament.md), Welle 0.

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

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch: Nach `setKey` auf eine kaputte Datei gibt es `*.corrupt-*` mit dem alten Inhalt und eine Zeile im Protokoll.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [ ] Test: Eine Datei mit neuerer `version` bleibt unverändert.
- [ ] Die drei zusammengesetzten Schreiber rufen `update`; `replace` hat außerhalb des Adapters keinen Aufrufer mehr, der vorher liest.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.4.
