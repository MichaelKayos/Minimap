---
stage: verify
---

# 28: Nach `/clear` bleibt das alte Anhängen bestehen

**What to build:** Nach `/clear` bleibt das alte Anhängen bestehen.

**Type:** bug

**Blocked by:** –

**Status:** resolved

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.6. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Nach `/clear` bleibt das alte Anhängen bestehen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.6 (*inferred*). **Was:** Zuerst mit echtem `claude` nachstellen: Laufen nach `/clear` zwei `claude attach` für denselben Job, oder beendet Claude Code den alten? Erlaubt (entschieden am 9. Dezember 2026): höchstens zwei kurze Sessions in einem leeren Ordner unter dem Scratchpad, ohne Schreibrechte im Repo. Geht das nicht, bleibt das Kriterium offen für einen Menschen. Danach: Die Oberfläche meldet das Ende einer Kachel (`terminal.detach` beim Abbau des Terminals); der Lebenszyklus kennt den Übergang zur neuen ID.

## Abnahmekriterien

- [x] Im Ticket steht das beobachtete Verhalten mit Version von Claude Code und Prozessliste.
- [x] Ein Fall in der Fixture-Tabelle des Lebenszyklus: Nach dem Wechsel der ID ist höchstens ein Terminal je Job angehängt und kein Eintrag bleibt zurück.
- [x] `src/main/terminal/CLAUDE.md` (Paket 0.7) nennt die Falle.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/terminal-28`), Kriterien offen für die Prüfung.
  - **Beobachtet mit echtem `claude` 2.1.341 (Claude Code), Linux:** Leerer Ordner unter dem Scratchpad (`…/scratchpad/clear-probe/`), einmal interaktiv vertraut (ohne Prompt, sofort `/exit`), dann `claude --bg` → `backgrounded · 037ca18c (idle)`. In einer PTY (120×40) `claude attach 037ca18c` (A), `/clear` gesendet; sonst keine Eingabe. `claude agents --json` danach: derselbe Eintrag `"id": "037ca18c"`, `sessionId` von `037ca18c-ef04-…` zu `fe2623e5-d37b-4de6-97bf-4f37fd74db67` gewechselt. Dann wie die App nach dem Wechsel ein zweites `claude attach 037ca18c` (B). Prozessliste 10 s danach (`ps -eo pid,ppid,etimes,args`, gekürzt):
    ```
    4018732    1338  39 claude daemon run --origin transient --spawned-by {"label":"claude --bg",…clear-probe…}
    4018744 4018732  39 claude bg-pty-host … --bg-spare …/41e24235.claim.sock
    4018745 4018732  39 claude bg-pty-host … --bg-spare …/af0162a7.claim.sock
    4018752 4018744  39 claude bg-spare …/41e24235.claim.sock      (pid des Jobs laut `claude agents`)
    4018753 4018745  39 claude bg-spare …/af0162a7.claim.sock
    4019002 4019000  30 claude attach 037ca18c                     (A, vor /clear)
    4019446 4019444   9 claude attach 037ca18c                     (B, nach /clear)
    ```
    **Claude Code beendet das alte `attach` nicht:** A und B liefen 45 s nebeneinander und zeigten beide denselben Bildschirm; kein „Session opened in another window“, kein Exit. Beide endeten erst, als die PTY geschlossen wurde (SIGHUP). Der schlechte Fall aus Review 3.6 tritt also ein: zwei `claude attach` für einen Job. (Commit `e3698ec2` sah mit 2.1.340 das Gegenteil, ein Hinauswerfen des offenen `attach`; mit 2.1.341 nicht nachvollziehbar.) Danach `claude stop 037ca18c` → `stopped 037ca18c`; Daemon und Spares endeten von selbst, `claude daemon status` → `not running`, kein `claude attach`/`bg-`-Prozess mehr. Der gestoppte Eintrag `037ca18c` steht noch in `claude agents --all`.
  - **Änderung:** Neuer Kanal `terminal.detach` (`{ sessionId, movedTo? }`, Nachricht). `TerminalPane.vue` meldet beim Abbau das Ende seines `attach` über `store.detach` (auch wenn ein `attach` erst nach dem Abbau zusagt und kein neues Terminal der Session da ist). `followRenamed`/`moveTerminal` merken die neue ID; die Meldung des alten Terminals trägt sie als `movedTo`. Im Lebenszyklus: Ereignis `detach` (nur das Fenster, das das Terminal zeigt), `Detached.movedTo`; `endingOf` zählt das endende alte `attach` auch für die neue ID, darum wird das Anhängen der neuen ID abgewiesen bzw. wartet (`terminalsEnded`), bis das alte zu Ende ist. Grenze: Ist die neue ID schon vor dem Wechsel als eigene Kachel offen (Fall „ist die neue ID schon offen“), laufen kurz zwei, bis das alte endet. `src/main/terminal/CLAUDE.md` nennt die Falle, `src/main/sessions/CLAUDE.md` verweist darauf.
  - **Prüfungen:** Neuer Fall in `fixtures/terminal-lifecycle/cases.json` (nach dem Wechsel der ID höchstens ein Terminal je Job, am Ende nur `neu` angehängt, kein Eintrag in `ending`); scheiterte vor der Änderung (`TypeError: handle is not a function`). Die Invariante des Tests zählt ein umgezogenes Terminal auch für die neue ID; Fälle können mit `left` den Endzustand nennen. Dazu Tests in `terminals.test.ts` (Hauptprozess) und `TerminalPane.test.ts` (Abbau, `movedTo`). `npm run typecheck`, `npm run lint`, `npm run check:fast` (275 Dateien, 2820 Tests grün), gezielte vitest-Läufe (73 Dateien, 577 Tests), `npm run quality:change -- --base feature/fundament` (Exit 0; gemeldet nur geerbte Befunde und eine Dublette `attach`/`resize` in `terminal-lifecycle.ts`, Warnstufe, Code unverändert), `npm run format`. E2E (fake) einzeln: „verbindet damit neu“ und „beim Beenden einer Session“ grün. Kein `npm run check` (Speicher, laut Auftrag).
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
- 2026-12-10, Nachprüfung unter Windows: Die dokumentierte Prozessliste mit Claude Code 2.1.341 und der Hinweis in src/main/terminal/CLAUDE.md wurden geprüft. Zusätzlich zeigte ein Regressionstest, dass nach einem Trennen vor der Meldung von /clear ein zweites Anhängen starten konnte. Der Lifecycle ordnet nun auch ein bereits endendes Terminal der neuen ID zu. Der neue Fixture-Fall prüft die Ablehnung bis zum Prozessende, danach den Start und einen leeren ending-Zustand. Unabhängige Nachprüfung: 45 Lifecycle-Tests grün. Gezielter Lauf: 223 Tests grün. npm run check (6733 bestanden, 29 übersprungen) und quality:change gegen feature/new-areas-codebase-quality-session-templates grün.
