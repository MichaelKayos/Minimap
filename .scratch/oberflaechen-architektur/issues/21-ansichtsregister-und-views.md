# 21: Ansichtsregister und `views` in den Daten einer Erweiterung

**What to build:** Eine Erweiterung meldet Ansichten mit der Typ-ID `<erweiterung>.<name>` an; ein Register im Renderer hält sie, und dieselben Daten lassen sich aus einem Manifest übersetzen.

**Type:** task

**Blocked by:** 15

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 1 · Entscheidungen 2, 3, 5, 22, 51, 54, 71, 101, 105, 108, 122

**Anforderungen:** A3, A9, A20, A21

**Geteilte Dateien:** `src/shared/plugins/define.ts`, `src/shared/plugins/registry.ts`, `src/shared/plugins/manifest-to-plugin.ts`, `src/renderer/src/plugins/define.ts`, `packages/extension-api` (erzeugte Typen).
**Wartet auf:** Pull Request #351 in `main` und den Abgleich danach: #351 gibt `src/shared/plugins/define.ts` das Feld `operations`; dieses Ticket ergänzt `views` daneben (Entscheidung 76).


## Abnahmekriterien

- [ ] `definePlugin` und `defineRendererPlugin` nehmen `views`: Typ-ID, Lader, Schema der Angaben und `stored`: ob die App die Ansicht merkt, dazu `name`, wenn sie heute anders heißt als ihre Typ-ID. Das Register gibt zu einer Typ-ID die Ansicht und zu gemerktem Namen und Angaben den Typ.
  - Prüfung: standard · Unit-Tests für Anmelden und Nachschlagen; ohne `stored` übersetzt die Datei nicht · test
- [ ] Tragen mehrere Ansichten denselben gemerkten Namen, brauchen alle `takes`; fehlt es einer, scheitert der Start der zweiten Erweiterung mit Grund.
  - Prüfung: standard · Unit-Test mit zwei Ansichten eines Namens, mit und ohne `takes` · test
- [ ] Zwei gleiche Typ-IDs lassen den Start der zweiten Erweiterung scheitern, mit einem Grund aus der geschlossenen Menge; die erste läuft weiter.
  - Prüfung: standard · Unit-Test mit zwei Erweiterungen derselben ID · test
- [ ] Eine Ansicht erklärt in ihren Daten, ob sie gleich geladen wird; das darf nur eine Kern-Erweiterung. Ein Test hält die Liste der gleich geladenen Ansichten: Eine neue braucht dort eine Zeile. Zulässig ist der heutige Stand (Entwurf, „Gleich geladen“); jedes Ticket trägt seine Ansichten beim Anmelden ein.
  - Prüfung: standard · Unit-Test: Ein Manifest mit dieser Angabe wird abgelehnt; die Liste im Test ist nach diesem Ticket leer · test
- [ ] Ein Manifest-Beispiel mit `views` übersetzt `manifestToPlugin` in dieselben Daten wie die Kern-Form. Ein echtes Manifest mit `views` lehnt `readManifest` mit `invalid-manifest` ab, statt den Schlüssel still zu streichen (Entscheidung 108).
  - Prüfung: standard · Unit-Test vergleicht beide Formen; ein zweiter prüft die Ablehnung · test
- [ ] Die Beiträge sind in `@minimap/extension-api` als `unstable` markiert; die erzeugten Typen des Pakets stimmen.
  - Prüfung: standard · Lint-Test der erzeugten Typen · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Entscheidung 80: Mit dem Register fällt die Zeile `src/renderer/src/frame/plugin-slots.ts` → `src/shared/workflows/autopilot-template.ts` auf der Ausgangsliste `imports/workflows.txt` weg; `LINES` in `tests/lint/rahmen-liste.test.ts` mit senken.
- 2026-12-25, Befund MAIN333-1 aus dem Review: Die Streichung steht jetzt als Kriterium. Offen: Das Ansichtsregister allein löst den Import nicht. Er hängt am Behälter `autopilotTemplates`, einem Beitrag nach Maß, und die löst erst Ticket 62. Den Weg legt der Entwurf fest (Ticket 13). Soll die Streichung nach Ticket 62, entscheidet das Luis, denn Entscheidung 80 nennt Stufe 1.
- 2026-12-25, nachgeführt: `LINES` gibt es seit TICKET-3 nicht mehr. Wer die Zeile aus Entscheidung 80 streicht, senkt stattdessen die Zahl in der ersten Zeile von `imports/workflows.txt` (heute `Zeilen: 11`). Das Kriterium nennt sie seit Entscheidung 91.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Dateien mit eigener Ansicht: Kopf, Hinweise und Umschalter der Vorschau (`FilePreview.vue`) bleiben stehen, und der Weg zurück aus dem Quelltext auch; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Die Daten einer Ansicht mit `files` dürfen das nicht verbauen. Test: eine Ansicht mit `files` und die allgemeine für `file` nebeneinander anmelden, unabhängig von der Reihenfolge gilt die mit `files`.
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Ein Manifest darf denselben Namen für Seite, Ribbon-Bereich und Feldart nutzen; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test: ein solches Manifest startet, die drei Beiträge stehen einzeln im Register.
- 2026-12-25, Entscheidung 122: Das Kriterium zur Streichung von `autopilot-template.ts` steht jetzt in Ticket 62. Alter Wortlaut: „Die Zeile `src/renderer/src/frame/plugin-slots.ts` → `src/shared/workflows/autopilot-template.ts` ist aus `scripts/quality/app-frame/imports/workflows.txt` gestrichen, die Zahl in der ersten Zeile von `imports/workflows.txt` ist um eins gesenkt (Entscheidungen 80 und 91).“ Trägt schon hier ein Weg ohne den Import, gilt er.
- 2026-12-25, Abgleich mit `main`: Zu `files` und `takes` klargestellt: `files` wird zuerst geprüft und braucht kein `takes`; ein Manifest kann `takes` nicht liefern. Unter mehreren Ansichten ohne `files` gilt weiter `takes`.
