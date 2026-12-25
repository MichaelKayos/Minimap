---
stage: verify
---
# 03: Hauptprozess liest, beobachtet und schreibt Releases

**What to build:** Der Hauptprozess liest die Release-Dateien unter `<Basisordner>/releases/plan/`, beobachtet den Ordner je Fenster und meldet den Stand; er legt Releases an und schreibt Frontmatter und Umfang nur nach dem Diff und nur auf den gelesenen Stand (`expect`).

Plan: [Releases](../spec.md), D1, D8, D11, D16, D20, D23, D27; Festlegungen 4, 5, 8, 9, 10, 11, 12. Vorbild: `src/main/environment/environment-file.ts`; Rezepte `docs/howto/beobachtetes-ding.md`, `docs/howto/port-mit-adapter.md`.

**Anforderungen:** A1, A12

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Einstieg: Lesen und Beobachten des Boards in `src/main/workflow/read.ts` und `watch.ts`; Schreiben über `update` und `createExclusive` des Ports `src/main/ports/environment-files.ts`; Routen `src/main/ipc/routes/workflow.ts`, Vertrag `src/shared/contract/` (eigene Datei für Releases).

## Abnahmekriterien

- [x] Lesen nutzt die Funktionen aus 02 und liefert je Datei Version, Stand der Datei (gültig, teilweise ungültig, ungültig mit Grund) und eine Kennung des gelesenen Stands; ein fehlender Ordner ergibt eine leere Liste, keinen Fehler.
  - Prüfung: standard · Tests mit Fakes der Ports zeigen leeren, gültigen und kaputten Ordner · manual
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release-Dateien lesen › ein fehlender Ordner ergibt eine leere Liste, keinen Fehler · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release-Dateien lesen › je Datei Name, Pfad, Kennung und Stand, nach SemVer geordnet; nur *.md direkt im Ordner · 64486a380
- [x] Beobachten je Fenster nur `<Basisordner>/releases/plan/`, Tiefe 0, nur `*.md`; eine Änderung von außen meldet den neuen Stand; ein zweites Beobachten beendet das erste; ein älterer Stand zählt nicht.
  - Prüfung: standard · Test mit echtem Ordner (`node-io`) meldet eine Änderung von außen · manual
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release-Dateien beobachten › beobachtet nur den Ordner, Tiefe 0, nur *.md, und meldet eine Änderung mit höherem Zähler; ein zweites watch beendet das erste; der Zähler läuft weiter, ein älterer Stand kommt nicht mehr · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.real-folder.test.ts › meldet einen Ordner, der erst entsteht, und jede Änderung von außen · 64486a380
  - Beleg: test · tests/unit/renderer/src/stores/releases.node.test.ts › useReleasesStore › verwirft einen älteren Stand, auch nach einem neuen Beobachten · 64486a380
- [x] Schreiben ändert nur die geänderten Felder; Text, unbekannte Schlüssel, Kommentare, Reihenfolge, BOM und Zeilenenden bleiben (Festlegung 9).
  - Prüfung: standard · Rundlauf-Test ohne Änderung am übrigen Text, mit CRLF und BOM · manual
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Felder › %s: ändert nur seine Zeilen, auch mit CRLF und BOM · 64486a380
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Felder › gleiche Werte und eine leere Änderung lassen die Datei Zeichen für Zeichen gleich · 64486a380
- [x] Geschrieben werden können `name`, `planned_release_date`, `release_date`, `status`, `scope`, `shipped`, `criteria` und `follow_ups`. An einem veröffentlichten Release nimmt das Schreiben nur `follow_ups` und den Abschnitt der Release Notes an (Festlegung 12), alles andere lehnt es mit einem Grund ab.
  - Prüfung: standard · Unit-Tests je Feld und für ein veröffentlichtes Release · manual
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Felder › %s: ändert nur seine Zeilen, auch mit CRLF und BOM · 64486a380
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Ablehnungen › ein veröffentlichtes Release nimmt %s nicht an · 64486a380
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Ablehnungen › ein veröffentlichtes Release nimmt follow_ups und die Release Notes an (Festlegung 12) · 64486a380
- [x] Der Abschnitt `## Release Notes` im Text lässt sich ersetzen oder anlegen; der übrige Text, Frontmatter, BOM und Zeilenenden bleiben (Festlegung 11).
  - Prüfung: standard · Rundlauf-Tests: Abschnitt fehlt, steht am Ende, steht zwischen zwei Überschriften · manual
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Release Notes › fehlt der Abschnitt, steht er danach am Ende · 64486a380
  - Beleg: test · tests/unit/shared/releases/write.test.ts › changedRelease: Release Notes › steht er zwischen zwei Überschriften, bleibt alles davor und danach · 64486a380
- [x] Schreiben gegen einen anderen Stand ergibt `changed`, Anlegen über eine vorhandene Datei `exists`; eine ungültige Datei oder ungültige Werte schreiben nichts. Gründe kommen aus einer geschlossenen Menge (`Refused<…>`), nie als freier Text (D8).
  - Prüfung: standard · Unit-Tests je Grund · manual
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Releases schreiben › hat sich eine von zwei Dateien geändert, schreibt es keine (changed) · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release anlegen › eine vorhandene Version ergibt exists und bleibt, wie sie ist · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Releases schreiben › veröffentlicht, ungültig, doppelt genannt oder außerhalb des Ordners: je ein Grund · 64486a380
- [x] Anlegen legt den Ordner `releases/plan/` an, wenn er fehlt, und schreibt `<version>.md` mit `schema_version: 1`; die Version muss SemVer sein und darf es noch nicht geben.
  - Prüfung: standard · Test legt das erste Release in einem leeren Basisordner an; `releases/` gilt danach nicht als Feature · manual
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release anlegen › zeigt erst den Diff, legt dann Ordner und Datei an; releases/ ist danach kein Feature · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Release anlegen › ungültige Version, ungültiges Datum und ein Basisordner draußen schreiben nichts · 64486a380
- [x] Mehrere Dateien in einem Schritt (für 07 und 05): Minimap prüft vor dem Schreiben den Stand jeder Datei und schreibt keine, wenn sich eine geändert hat; geschrieben wird in der Reihenfolge, die der Aufrufer nennt (Festlegung 8).
  - Prüfung: standard · Test mit zwei Dateien, von denen eine von außen geändert wurde, schreibt nichts · manual
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Releases schreiben › hat sich eine von zwei Dateien geändert, schreibt es keine (changed) · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Releases schreiben › mehrere Dateien: je Datei ein Diff, dann geschrieben in der Reihenfolge des Aufrufers · 64486a380
- [x] Der Vertrag zum Renderer läuft über Valibot-Schemas (ADR 0002); kein zusätzliches Recht wird angefragt (D8).
  - Prüfung: standard · Vertragstests für Lesen, Beobachten, Anlegen und Schreiben · manual
  - Beleg: test · tests/unit/main/ipc/routes/releases.test.ts › Route der Release-Dateien › beobachten, anlegen, Vorschau und Schreiben in der Form des Vertrags · 64486a380
  - Beleg: test · tests/unit/main/ipc/routes/releases.test.ts › Route der Release-Dateien › nur Fenster; nur Anlegen und Schreiben ändern etwas · 64486a380
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-20, angelegt aus dem Grilling (Spec D1 bis D11).

- 2026-12-20 · Übergabe an den Autopilot.

- 2026-12-24 · Dazu: `criteria`, `follow_ups` und der Abschnitt der Release Notes, damit 10, 11 und 12 den Hauptprozess nicht mehr ändern.

- 2026-12-24 · gebaut in Welle 2 (Commits 463afeda4, 3348ec82d), Prüfung am Ende. Dazu `previewCreate`: Anlegen zeigt erst den Diff (ADR 0042, Ticket 04). `quality:change` grün; `check:fast` mit fünf Testdateien, die unter Last scheiterten und einzeln bestehen (`mcp-server-mode`, `design-system-prototype`, `token-blocks`, `mcp-process`, `point-evidence`). Gelesen werden höchstens 500 Dateien, aufsteigend.

- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte.
