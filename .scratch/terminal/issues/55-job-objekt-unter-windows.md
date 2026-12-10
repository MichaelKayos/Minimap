# 55: Job-Objekt unter Windows: `force` beendet jeden Prozess des Terminals

**What to build:** Unter Windows läuft jedes Terminal im PTY-Helfer in einem eigenen Job-Objekt; `force` beendet den Job und damit jeden Prozess darin, auch ein Kind, das nicht an der Pseudokonsole hängt. Erst dann gilt die Zusage an `PtyHandle.kill` auch unter Windows.

**Type:** task

**Blocked by:** –

**Status:** needs-info

Herkunft: [terminal/54](54-force-beendet-ganze-sitzung.md) (Plan Politur, Paket 6.1), Entscheidung des Koordinators am 10.12.2026: Unix ist dort umgesetzt, Windows kommt hierher. Bezug: [terminal/25](25-entscheidung-prozessbaum-beenden.md) (Entscheidung: Job-Objekt aus einem eigenen kleinen N-API-Addon im PTY-Helfer, Prebuild nur für win-x64, kein Patch an node-pty), [terminal/43](43-shell-ende-und-schliessen.md), Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 3.

## Entwurf

**Heute:** `force` ruft im Helfer `killProcess(pid)` (`src/main/adapters/node-pty/win32/host.ts`, umgesetzt in `win32/process.ts` als `process.kill(pid)`); das trifft nur den Prozess selbst. Mit dem mitgelieferten ConPTY schließt node-pty nur die Pseudokonsole. Der Fall `tree` in `fixtures/pty/conformance-cases.json` steht für den Windows-Adapter als bekannte Lücke (`knownGap.win32`), der Port sagt für Windows nichts zu.

**Zu entscheiden (durch den Menschen):**
1. **Bau des Addons:** Werkzeug (node-gyp oder ein anderes), dazu eine neue devDependency, die `node_modules` ändert (laut Plan läuft ein solches Paket allein).
2. **Auslieferung:** Herkunft des Prebuilds (eingecheckt oder in der CI unter Windows gebaut), Packen mit electron-builder (`asarUnpack`), Laden im Helfer.
3. **Wettlauf beim Start:** Der Prozess kommt erst nach `spawn` ins Job-Objekt (unter der Beta von node-pty ist die PID bis zum Start 0). Ein Kind, das vorher startet, entgeht dem Job. Wege: den Wettlauf hinnehmen und benennen, oder den Prozess anders anlegen.

**Genannte Alternative ohne Addon:** `taskkill /T /F /PID <pid>` beendet nach Elternprozessen. Waisen (Kinder eines schon beendeten Prozesses) trifft das nicht, und es ist kein Job-Objekt (Abweichung von terminal/25).

**Danach:** `knownGap.win32` am Fall `tree` streichen, die Zusage am Port (`src/main/ports/pty.ts`) auf Windows ausdehnen.

## Abnahmekriterien

- [ ] Die drei Fragen oben sind entschieden und hier vermerkt.
- [ ] Der Fall `tree` besteht ohne `knownGap` in der Windows-Schleife (`conformance.win32.test.ts`) und in der CI unter Windows mit echtem ConPTY (sobald technik/91 die Suite dort laufen lässt).
- [ ] Der Kommentar an `PtyHandle.kill` sagt die Zusage auch für Windows zu.

## Comments

- 2026-12-10, angelegt aus terminal/54 (Entscheidung des Koordinators).
- 2026-12-10, Entscheidung im Gespräch (Welle 6): Unter Windows vorerst **keine Zusage**; kein Job-Objekt, weder über ein eigenes Addon noch über `koffi`, und kein `taskkill`. Das Ticket bleibt offen für später. Erster Schritt, wenn es drankommt: ein eigener Test, der nur in der CI unter Windows läuft und misst, was nach `force` wirklich übrig bleibt (Terminal mit Kind starten, `force`, Prozesse prüfen), unabhängig von technik/91. Den Wettlauf beim Start nimmt der Mensch hin; ein Job für den Helfer ist nicht gewünscht. Vorgestellte Wege mit Vor- und Nachteilen: eigenes N-API-Addon, FFI über `koffi`, `taskkill /T /F` mit Momentaufnahme, keine Zusage.
- 2026-12-10, Merge in `feature/terminal-shell`: [terminal/25](25-entscheidung-prozessbaum-beenden.md) bringt schon ein Job-Objekt je Terminal unter Windows, aus dem eigenen N-API-Addon `native/job-object/` im PTY-Helfer (ADR [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md)); die Zusage an `PtyHandle.kill` gilt dort auch für Windows, und `knownGap.win32` ist gestrichen. Den Bau des Addons im CI statt als Datei im Repository verfolgt [terminal/58](58-addon-des-job-objekts-im-ci-bauen.md).
