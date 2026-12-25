---
stage: verify
---

# 03: `stores/terminals.ts`: Platzieren von Sessions in Feldern abtrennen

**What to build:** Die Wege, die eine Session in ein Feld bringen oder daraus nehmen, ziehen aus `stores/terminals.ts` in einen eigenen Store; `terminals.ts` behält Anhängen, Aufbau und Wiederaufnehmen.

**Type:** task

**Status:** ready-for-agent

## Befund

- `src/renderer/src/stores/terminals.ts:342-441`: `open`, `backToGrid`, `openable`, `contentFor`, `openSessionAt`, `replaceWithSession`, `openSessionInto`, `openSessionBeside`, `closePane`, `openSession`, `switchSession` legen fest, in welches Feld eine Session kommt. Daneben stehen Anhängen und Aufbau (`resume` ab `:453`, `builds`, `typeAhead`, `retryAttach`, `detach`, `fail`) und das Folgen der Leseansichten bei Umbenennen (`:241-340`).
- Die Datei ist die meistgeänderte der Oberfläche: 116 Commits seit 2026-10-18. Sie liegt mit etwa 396 Codezeilen 4 Zeilen unter der Grenze von ESLint.
- `stores/terminals.ts:545`: 44 Mitglieder, 37 Importeure, 7 andere Stores als Abhängigkeit.
- architecture/97 hat den Store schon einmal geteilt (in der Prüfspalte); seitdem ist er wieder an die Grenze gewachsen.

## Abnahmekriterien

- [x] Ein neuer Store (Name im Ticket festgehalten) hält das Platzieren von Sessions in Feldern; `terminals.ts` kennt ihn nicht oder nur in eine Richtung, ohne Kreis.
  - Prüfung: standard · Importe beider Dateien zeigen eine Richtung · manual
  - Beleg: test · session-panes.ts importiert terminals.ts, umgekehrt kein Import; fallow ohne Kreis im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] `stores/terminals.ts` liegt unter 300 Codezeilen.
  - Prüfung: standard · Zählung im Kommentar · manual
  - Beleg: befehl · Zählung wie ESLint max-lines: 291 · f7e1724df
- [x] Verhalten unverändert: Tests ändern sich nur in Importen und im Store, an dem ein Mitglied hängt.
  - Prüfung: standard · Diff der Tests zeigt nur Importe und Store-Namen · manual
  - Beleg: befehl · git diff -M bd8fa8bdc f7e1724df -- tests: keine entfernte oder geänderte expect(-Zeile · f7e1724df
- [x] `npm run check:fast`, die betroffenen E2E (`node tests/e2e/run.mjs --affected`) und `npm run quality:change` sind grün, ohne neuen Befund; der CI-Lauf am Pull Request ist grün (`Entwurf grün`).
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual
  - Beleg: befehl · CI-Lauf 51783498278 „Entwurf grün“: Typen, fallow, Unit-Tests und 254 E2E-Fälle unter Linux; check:fast (11 883 Tests) und quality:change ohne sicheren neuen Befund (Review-Sitzung, auf c4d295ffc, unterscheidet sich nur in einem Zeilenumbruch) · f7e1724df

## Comments

- 2026-12-24, nachgeprüft auf `abbbc1c12` und auf `ready-for-agent` gesetzt (Luis: nachprüfen und freigeben). `stores/terminals.ts` hat 602 Zeilen; die genannten Wege (`open` ab `:348`, `backToGrid`, `closePane`, `switchSession`) und `resume` (`:458`) stehen weiter dort. Die Zeilennummern im Befund sind um wenige Zeilen verschoben, der Befund gilt. Blockiert oberflaechen-architektur/34.
- 2026-12-24, für den Autopilot nachgeführt: Prüfweg nach `AGENTS.md` (schnelle Schleife lokal, CI am Pull Request).
- 2026-12-25, gebaut.
  - **Store:** `src/renderer/src/stores/session-panes.ts` (`useSessionPanesStore`) mit `open`, `back`, `contentFor`, `openSessionAt`, `openSessionInto`, `openSessionBeside`, `replaceWithSession`, `openSession`, `switchSession`. Er importiert `terminals.ts`, umgekehrt nicht. Klasse Bereich (Sessions), darum nicht in `scripts/quality/app-frame/classes.json`: Er hält keinen Zustand der Hülle und kennt Sessions.
  - **Abweichung:** `closePane` kennt keine Session und steht jetzt in `stores/view-panes.ts` (Rahmen). `PaneMenu.vue` und `PaneActions.vue` brauchen `terminals.ts` damit nicht mehr; ihre zwei Zeilen in `imports/sessions.txt` sind weg.
  - **Codezeilen** (ohne Leerzeilen und Kommentare, wie `max-lines`): `stores/terminals.ts` 392 → 282, `session-panes.ts` 86. Das Platzieren allein genügte nicht (unter 300); darum zogen auch das Folgen der Leseansichten (`composables/use-reading-follow.ts`) und die Reihenfolge beim Anhängen (`composables/use-attach-turns.ts`) aus, nach dem Vorbild von `use-terminal-builds.ts`.
  - Den Fall „als Leseansicht zeigen“ brauchen `openSession` und das Fortsetzen einer nativen Session; er bleibt als `openReading` in `terminals.ts`, damit kein Kreis entsteht.
- 2026-12-25, Befunde aus dem Review behoben.
  - **Kante aus dem Rahmen weg:** `contentFor` steht in `stores/terminals.ts`, daneben `sessionContent`, das auch `session-panes.ts` nimmt. `stores/right-sidebar.ts` (Rahmen) importiert `session-panes.ts` nicht mehr; ihre Zeile in `imports/sessions.txt` ist gestrichen, `tests/lint/rahmen-liste.test.ts` ist grün.
  - **Codezeilen** (ohne Leerzeilen und Kommentare): `terminals.ts` 282 → 291, `session-panes.ts` 86 → 76.
  - **Ordner:** `composables/use-attach-turns.ts` liegt jetzt als `stores/attach-turns.ts` neben ihrem Store: Nur dessen Setup ruft sie, und sie hält dessen Zustand (Tabelle „Was ist die Datei?“ in `docs/architecture.md`). Einen eigenen Test hatte sie nicht; die Regeln prüft `attach-queue.node.test.ts`. Der Kopfkommentar steht dort und in `use-reading-follow.ts` am Anfang der Datei.
  - **Tests:** vier neue Fälle für `resume` einer nativen Session in `terminals-resume.test.ts` (ohne Feld, mit Feld, Feld in einem Tab dahinter, mit Grund).
  - `docs/architecture.md`: Der Satz zu `session-panes.ts` steht hinter dem zu `view-frame.ts`, „nur diese vier“ meint wieder die vier Stores davor.
  - **Abweichung, nachgetragen:** In `terminals.sessions.test.ts` änderte sich beim Bauen nicht nur Import und Store: Die zwei `beforeEach` sind zu einem zusammengelegt (`api = fakeApi()` steht jetzt am Anfang des zweiten). Ablauf und Prüfungen sind gleich.
- 2026-12-25, Befund NACHARBEIT-1 behoben: Die zwei `beforeEach` in `terminals.sessions.test.ts` sind wieder getrennt und stehen wie vorher; die Zeile, die für `max-lines` fehlte, spart ein zusammengelegter Import (`FakeApi` kommt jetzt über `api-module.ts`). Die Abweichung oben gilt damit nicht mehr, der Diff der Tests zeigt nur Importe und Store-Namen.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei.
