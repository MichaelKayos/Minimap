---
stage: build
---

# 55: Job-Objekt unter Windows: `force` beendet jeden Prozess des Terminals

**What to build:** Unter Windows läuft jedes Terminal im PTY-Helfer in einem eigenen Job-Objekt; `force` beendet den Job und damit jeden Prozess darin, auch ein Kind, das nicht an der Pseudokonsole hängt. Erst dann gilt die Zusage an `PtyHandle.kill` auch unter Windows.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Herkunft: [terminal/54](54-force-beendet-ganze-sitzung.md) (Plan Politur, Paket 6.1), Entscheidung des Koordinators am 10.12.2026: Unix ist dort umgesetzt, Windows kommt hierher. Bezug: [terminal/25](25-entscheidung-prozessbaum-beenden.md) (Entscheidung: Job-Objekt aus einem eigenen kleinen N-API-Addon im PTY-Helfer, Prebuild nur für win-x64, kein Patch an node-pty), [terminal/43](43-shell-ende-und-schliessen.md), Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 3.

## Entwurf

**Ausgangslage vor terminal/25:** `force` rief im Helfer `killProcess(pid)` auf und traf nur den Prozess selbst. node-pty schloss die Pseudokonsole. Der Fall `tree` in `fixtures/pty/conformance-cases.json` führte Windows als bekannte Lücke (`knownGap.win32`).

**Damals offene Entscheidungen:**
1. **Bau des Addons:** Werkzeug (node-gyp oder ein anderes), dazu eine neue devDependency, die `node_modules` ändert (laut Plan läuft ein solches Paket allein).
2. **Auslieferung:** Herkunft des Prebuilds (eingecheckt oder in der CI unter Windows gebaut), Packen mit electron-builder (`asarUnpack`), Laden im Helfer.
3. **Wettlauf beim Start:** Der Prozess kommt erst nach `spawn` ins Job-Objekt (unter der Beta von node-pty ist die PID bis zum Start 0). Ein Kind, das vorher startet, entgeht dem Job. Wege: den Wettlauf hinnehmen und benennen, oder den Prozess anders anlegen.

**Genannte Alternative ohne Addon:** `taskkill /T /F /PID <pid>` beendet nach Elternprozessen. Waisen (Kinder eines schon beendeten Prozesses) trifft das nicht, und es ist kein Job-Objekt (Abweichung von terminal/25).

**Danach:** `knownGap.win32` am Fall `tree` streichen, die Zusage am Port (`src/main/ports/pty.ts`) auf Windows ausdehnen.

## Abnahmekriterien

- [x] Die drei Fragen oben sind entschieden und hier vermerkt.
- [ ] Der Fall `tree` besteht ohne `knownGap` in der Windows-Schleife (`conformance.win32.test.ts`) und in der CI unter Windows mit echtem ConPTY (sobald testarchitektur/16 die Suite dort laufen lässt).
- [x] Der Kommentar an `PtyHandle.kill` sagt die Zusage auch für Windows zu.

## Comments

- 2026-12-10, angelegt aus terminal/54 (Entscheidung des Koordinators).
- 2026-12-10, Entscheidung im Gespräch (Welle 6): Unter Windows vorerst **keine Zusage**; kein Job-Objekt, weder über ein eigenes Addon noch über `koffi`, und kein `taskkill`. Das Ticket bleibt offen für später. Erster Schritt, wenn es drankommt: ein eigener Test, der nur in der CI unter Windows läuft und misst, was nach `force` wirklich übrig bleibt (Terminal mit Kind starten, `force`, Prozesse prüfen), unabhängig von testarchitektur/16. Den Wettlauf beim Start nimmt der Mensch hin; ein Job für den Helfer ist nicht gewünscht. Vorgestellte Wege mit Vor- und Nachteilen: eigenes N-API-Addon, FFI über `koffi`, `taskkill /T /F` mit Momentaufnahme, keine Zusage.
- 2026-12-10, Merge in `feature/terminal-shell`: [terminal/25](25-entscheidung-prozessbaum-beenden.md) bringt schon ein Job-Objekt je Terminal unter Windows, aus dem eigenen N-API-Addon `native/job-object/` im PTY-Helfer (ADR [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md)); die Zusage an `PtyHandle.kill` gilt dort auch für Windows, und `knownGap.win32` ist gestrichen. Den Bau des Addons im CI statt als Datei im Repository verfolgt [terminal/58](58-addon-des-job-objekts-im-ci-bauen.md).
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): `d8e72f68` baut das Job-Objekt als eigenes Node-API-Addon mit node-gyp. Das eingecheckte win32-x64-Prebuild wird im Paket als Ressource unter `resources/job-object/` geladen. Der Helfer ordnet den Prozess zu, sobald seine PID feststeht. Der Wettlauf beim Start, Breakaway und die Abhängigkeit vom geladenen Addon stehen in [ADR 0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md) und am [Port](../../../src/main/ports/pty.ts).
- Die Windows-CI startet `test:pty`. Der [native Test](../../../tests/unit/main/adapters/node-pty/win32/job-object.pty.test.ts) prüft `force` mit echtem ConPTY direkt am Helfer. In der [Windows-Schleife](../../../tests/unit/main/adapters/node-pty/conformance.win32.test.ts) fehlen echte Prozesse für die `tree`-Fälle. Die [vollständige Electron-Konformität mit ConPTY](../../../tests/unit/main/adapters/node-pty/conformance.win32.pty.test.ts) wird weiterhin übersprungen (testarchitektur/16). Damit ist das zweite Kriterium nur teilweise belegt. Für die manuelle Abnahme am Paket bleibt [terminal/57](57-prozessbaum-von-hand-pruefen.md) maßgeblich.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund.

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Die bisher übersprungene Windows-Konformität über Electron und echtes ConPTY prüfen. 2. Den unabhängigen Dienst schützen, keine Plattform-Lücken durch schwächere Erwartungen überdecken. Abgleich mit testarchitektur/15 und 44.

- 2026-12-12, Gebaut in Welle 1, Prüfung am Ende. `0eb6745c8`, `a0e204804`, `62700ca29`, `a0a9c9603`. Der native Windows-Treiber startet den echten Helfer unter Electron, prüft das geladene Job-Objekt und ConPTY. 50/50 Fälle bestanden einschließlich 19 Baumfällen (110,38 s). Drei rein synthetische Fälle laufen weiterhin im simulierten Treiber. Die CI ist noch nicht gelaufen.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Erneute native Abnahme auf dem integrierten Stand unter Windows. `npm run test:pty` bestand mit 58 Tests, davon 50 mit echtem Helfer einschließlich aller 19 Baumfälle. 61 plattformfremde Fälle übersprungen. Die rein simulierte Schleife unterstützt weiter keine echten Prozesse. Der Nachweis im öffentlichen CI-Lauf bleibt offen.
