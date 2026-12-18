---
stage: verify
---

# 30: Grenze für `main`: keine Adapter, kein `node:fs` außerhalb der Adapter

**Früher:** `codebase-quality/67`

**What to build:** Für `eslint-plugin-boundaries` sind die 51 flachen Dateien in `src/main/` und die Funktionsordner das unbeschränkte Element `main`. 21 von ihnen importieren Adapter direkt, 15 `node:fs`. Eine Regel mit Ratsche hält den Stand fest und lässt ihn nur schrumpfen.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- Neue Regel: `main` importiert aus `adapters` nur Typen. Heutige Verstöße (21 Dateien, 33 Importzeilen) in `eslint-suppressions.json`.
- `node:fs`, `node:fs/promises` und `node:child_process` nur unter `src/main/adapters/**` und `src/main/app/**`; heutige Verstöße in die Liste. Die Regel aus `architecture/25` und `architecture/37` für `workflow/` und `setup/` geht darin auf.
- Die fünf ruhenden Regeln für `src/main/features/*` bleiben, bis die Entscheidung zum Ordnerumzug steht.
- Die Tickets zum Datei-Port (Welle 2) und zum Zusammenbau (Welle 3) räumen die Liste ab; dieses Ticket behebt nichts.

## Abnahmekriterien

- [x] Ein neuer Import eines Adapters aus einer Datei in `src/main/workflow/` lässt `npm run lint` scheitern (Test in `tests/lint/grenzen.test.ts`).
- [x] Ein neuer Import von `node:fs` aus `src/main/sessions/` lässt `npm run lint` scheitern (Test).
- [x] Die Zahl der neuen Unterdrückungen steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt in `eslint.config.js` (neuer Block für `src/main/**` ohne `adapters/`, `app/`, `ipc/`, `ports/`, Board und Einrichtung; Board und Einrichtung wiederholen die Einschränkungen im eigenen Block, weil je Datei nur ein Eintrag für `no-restricted-imports` gilt) und `tests/lint/grenzen.test.ts` (zwei neue Tests: Adapter nur als Typ, `node:fs`/`node:child_process` nur in Adaptern und `app/`; sie prüfen auch `workflow/` und `sessions/`). `npm run check` grün (mit `VITEST_MAX_WORKERS=2`). Windows, macOS, CI und E2E nicht geprüft.
- Neue Unterdrückungen in `eslint-suppressions.json`: 43 Zeilen in 28 Dateien (vorher 14 Dateien mit je 1, jetzt 40 Dateien, Summe 57). Davon 24 Importzeilen von Adaptern in 21 Dateien (der Entwurf nannte 33 Zeilen; Typimporte zählen nicht) und 19 Importzeilen von `node:fs`, `node:fs/promises` oder `node:child_process` in 14 Dateien (die Regel für `workflow/` und `setup/` aus architecture/25 und architecture/37 bleibt in ihrem Block und verbietet `node:child_process` zusätzlich). Zwei Dateien (`diagnostics.ts`, `menu.ts`) hatten schon einen `electron`-Eintrag und stehen jetzt mit Zähler 2.
- Abweichung: `ipc/` und `ports/` sind von der Adapter-Regel ausgenommen (`ipc/` ist ein eigenes Element mit der Zonenregel in fallow, `ports/` prüft `boundaries/dependencies`); `node:fs` gilt dagegen für alles außer `adapters/` und `app/`, auch `ipc/`.
- Grenze der Ratsche: `no-restricted-imports` zählt je Datei über alle Gründe zusammen (electron, Adapter, `node:fs`). Wer in einer gelisteten Datei einen Import eines anderen Grundes hinzufügt, wird erst gemeldet, wenn die Summe den Zähler übersteigt. Darum prüfen zwei Tests in `grenzen.test.ts` ihre Eigenschaft jetzt an Dateien ohne Eintrag (`src/main/about.ts`) beziehungsweise am Quelltext (Liste der vom Page-Port befreiten Dateien enthält kein `electron` mehr); der zweite Test las vorher die Liste der Unterdrückungen.
- Die Tests der Adapter für ClaudeData und Plattform erwarten jetzt zusätzlich die Meldung der neuen Regel für Wertimporte (`../adapters/claude-data` als Wert, nicht als Typ, wird nun ebenfalls gemeldet).
- Die fünf ruhenden Regeln für `src/main/features/*` unverändert. `npm run quality:change -- --base feature/fundament` ohne Befund.
- 2026-12-09, Review: zurück in den Bau. Geprüft: `npm run lint` grün, `tests/lint/` grün (146 Tests), `npm run check` der Welle grün (Lauf des Koordinators auf `feature/fundament`, 14b702b). Die Liste in `eslint-suppressions.json` stimmt: bei b5ec054 ohne Unterdrückungen gelintet, ergibt genau 57 Befunde von `no-restricted-imports` (14 `electron`, 24 Adapter als Wert, 19 `node:fs`/`node:fs/promises`), je Datei gleich dem Zähler, nichts anderes versteckt. Kein neues `eslint-disable` oder `fallow-ignore`, keine Änderung außerhalb des Tickets. Offen:
  - **`src/main/ipc/` darf `node:fs` und `node:child_process`.** Der neue Block in `eslint.config.js` nimmt `src/main/ipc/**` aus, und der Block für `ipc/` in `no-restricted-syntax` sperrt `node` nicht. Probe am heutigen Stand: `import * as fs from 'node:fs'` und `import * as cp from 'node:child_process'` in `src/main/ipc/publish.ts` ergeben keinen Befund. Der Entwurf verlangt „nur unter `src/main/adapters/**` und `src/main/app/**`“, 26 legt diese Regel ausdrücklich zu ESLint (fallow prüft sie nicht), und der Kommentar oben („`node:fs` gilt dagegen für alles außer `adapters/` und `app/`, auch `ipc/`“) stimmt nicht. Zu tun: einen Block für `src/main/ipc/**` (ohne Tests) mit `electronRestriction`, ClaudeData, Plattform und `nodeSystemRestrictions`, aber ohne `adapterRestriction` (das übernimmt fallow), und im Test „lässt node:fs und node:child_process nur in Adaptern und im Zusammenbau zu“ eine Probe unter `src/main/ipc/` (an einer echten Datei, weil der projectService neue Dateien nicht kennt). Heutige Verstöße in `ipc/` gibt es keine.
  - Nebenbei, nicht blockierend: Drei geänderte Tests prüfen jetzt mit `toContainEqual` statt `toEqual` (ClaudeData-Leser, Plattform zweimal). Schärfer wäre, beide erwarteten Meldungen (ClaudeData bzw. Zusammenbau und „nur Typen“) genau zu nennen, damit eine dritte, unerwartete Meldung auffällt.
- 2026-12-09, Nacharbeit nach dem Review: neuer Block in `eslint.config.js` für `src/main/ipc/**` (ohne Tests) mit `electronRestriction`, ClaudeData, Plattform-Objekt und `nodeSystemRestrictions`, ohne `adapterRestriction` (ipc → adapters verbietet fallow). Der Test „lässt node:fs und node:child_process nur in Adaptern und im Zusammenbau zu“ prüft jetzt `node:fs`, `node:fs/promises` und `node:child_process` an der echten Datei `src/main/ipc/publish.ts`. Keine Verstöße in `ipc/`, darum keine neuen Unterdrückungen (Liste unverändert bei 57). Die Abweichung oben stimmt damit: `ipc/` ist von der Adapter-Regel ausgenommen, `node:fs` und `node:child_process` sind dort verboten.
- Drei Aussagen im Test, die nur `toContainEqual` prüften (ClaudeData-Leser, Plattform-Objekt, `folders.ts`), nennen jetzt beide erwarteten Meldungen genau (`toEqual`).
- Grenze: Dynamische Importe (`import('node:fs')`) und `require` sind von der Regel nicht erfasst, im Hauptprozess wie zuvor (`importSyntax` kennt für `src/main` kein `node`); nicht Teil dieses Tickets.
- `VITEST_MAX_WORKERS=1 npm run check` grün (420 Testdateien, 4525 Tests). Windows, macOS, CI und E2E nicht geprüft.
- 2026-12-09, Review nach der Nacharbeit: alle Kriterien halten. Der Befund ist behoben: `import * as fs from 'node:fs'` und `import * as cp from 'node:child_process'` in `src/main/ipc/publish.ts` ergeben je einen Befund von `no-restricted-imports`; in derselben Probe melden `electron`, das Agent SDK und das Plattform-Objekt weiter (der neue Block für `ipc/` enthält alle Einschränkungen des allgemeinen Blocks für den Hauptprozess, überschattet also nichts); Probe danach entfernt. Die drei Aussagen prüfen wieder genau mit `toEqual` (beide Meldungen benannt). `npm run lint` grün, `tests/lint/` grün (146 Tests), `npm run check` der Welle grün (Koordinator, 14b702b; die Nacharbeit läuft im Schlusslauf der Welle mit). Die Nacharbeit ändert nur `eslint.config.js`, `tests/lint/grenzen.test.ts` und dieses Ticket; keine neue Unterdrückung, kein `eslint-disable` oder `fallow-ignore`, keine gelockerte Regel. Dynamische Importe und `require` von `node:fs` verlangt kein Kriterium; Hinweis, kein Mangel.
