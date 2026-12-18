---
stage: verify
---

# 51: Review „Tauri-Bereitschaft“ und Ticketstände richtigstellen

**Früher:** `technik/108`

**What to build:** Der Review vom 8. Dezember 2026 fand überholte Angaben in `docs/review/tauri-readiness.md` und widersprüchliche Stände in vier Tickets.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 8. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- `docs/review/tauri-readiness.md`: 131 Vertragseinträge (58 Anfragen, 30 Nachrichten, 43 Ereignisse) statt 121; 14 Änderungsarten statt 15; Abschnitt F: `-webkit-app-region` steht an 12 Stellen, `structuredClone` an 3, Anchor Positioning auch in `TicketStatusMenu.vue`. Oben einen Verweis auf `docs/review/foundation-review.md`.
- `testarchitektur/15` und `testarchitektur/17`: umgesetzt (`61144a7`, `983494c`), aber ohne `stage`; je ein Kriterium ist offen. Unter `## Comments` festhalten, was fehlt; nicht in die Prüfspalte schieben, solange ein Kriterium offen ist.
- `testarchitektur/18`: Das Kriterium „Ursache benannt“ ist abgehakt, der eigene Kommentar sagt „nicht bewiesen“; `Status: needs-triage` widerspricht `stage: verify`. Das Häkchen zurücknehmen und `stage` entfernen.
- `42`: Der Kommentar nennt 55 Fälle, es sind 51.

## Abnahmekriterien

- [x] Die genannten Angaben in `tauri-readiness.md` stimmen mit dem Code überein (je mit dem Befehl geprüft, der sie zählt; die Befehle stehen unter `## Comments`).
- [x] Die vier Tickets sind berichtigt.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 8.
- 108 (Umsetzung, 2026-12-08): Zählungen gegen den Stand von `fund/technik-108` (Basis `1fd6f91`), nicht aus dem Entwurf.
  - Verträge: temporärer Vitest-Test (nach dem Lauf gelöscht, nicht eingecheckt) geht die Einträge jedes Bereichs in `contract` (`src/shared/contract/index.ts`) durch und zählt die mit `kind`: 60 `request`, 28 `message`, 40 `event`, zusammen 128. Die drei Sitzungs-Ereignisse `terminal.onData`, `onSessionExit`, `onReadScreen` stehen als Typ in `index.ts` und sind keine Vertragseinträge; sie sind nicht mitgezählt.
  - Abweichung vom Entwurf: 131 mit 58/30/43 ließ sich nicht reproduzieren. Die Aufteilung 58/30 passt rechnerisch zu 60/28 minus den zwei Nachrichten, die `reliability/06` zu Anfragen gemacht hat. Die 43 Ereignisse ergeben sich nur, wenn die drei Sitzungs-Ereignisse mitgezählt werden (40 + 3). Im Dokument steht 128 mit dieser Zählweise.
  - Änderungsarten: `TicketChange` in `src/shared/workflow/model.ts` hat 12 Varianten (`stage` bis `status`); `Change` in `src/shared/workflow/apply-change.ts` ergänzt `wontfix` und `revive`, zusammen 14. Fixtures: `python3` über das Feld `cases` der 14 Dateien unter `src/shared/workflow/fixtures/changes/` = 51 Fälle.
  - `grep -rn webkit-app-region src | wc -l` = 12 Zeilen, `grep -rl webkit-app-region src | wc -l` = 11 Dateien (`src/renderer`).
  - `grep -rn structuredClone src` = 3 Zeilen in 1 Datei (`workflow/WorkflowConfigDialog.vue`).
  - `grep -rlE 'anchor-name|anchor\(' src` = `workflow/ConfigColorPicker.vue` (mit JavaScript-Rückfall, `CSS.supports('anchor-name')`) und `workflow/TicketStatusMenu.vue` (ohne Rückfall). Für Ticket user-interface/01 heißt das: Der Entwurf dort nennt nur die Farbauswahl; das Menü ohne Rückfall fehlt dort.
- Berichtigt: `docs/review/tauri-readiness.md` (Verweis oben auf `foundation-review.md`; Zahl der Verträge in §1; „14 change kinds“ in Zeile 76; §F mit `-webkit-app-region`, `structuredClone` und Anchor-Positionierung). `testing/13` und `testing/19`: je ein Kommentar, kein `stage`, Status unverändert. `testing/20`: Häkchen bei „Ursache benannt“ zurück, `stage: verify` entfernt, Status `needs-triage` bleibt. `42`: Fallzahl 55 → 51, gezählt wie oben. Das Abnahmekriterium von 76 nennt noch „15 Arten“ und ist damit falsch; es wurde nicht geändert, siehe dort.
- Nicht geprüft: Die übrigen Zahlen in `tauri-readiness.md` (zum Beispiel 47 Dateien mit `electron`-Import, 105 E2E-Fälle, 84 `main(...)`-Aufrufe, 77 Test-Dateien, 16 `app.getPath`) sind nicht gegengezählt; der Entwurf nennt sie nicht.
- `npm run check`: erster Lauf wurde beendet (Exit 137, Speicher; andere Agenten laufen); nach dem Warten Wiederholung grün (Exit 0): 414 Testdateien, 4377 Tests bestanden, 15 übersprungen. Fallow läuft nur berichtend (69 über der Schwelle, Hinweis wie in `quality/10`).
- Review (2026-12-08): Alle Kriterien geprüft und erfüllt. Gegengezählt: Verträge 60/28/40 = 128 (Aufrufe von `request`/`message`/`event` in `src/shared/contract`), 14 Änderungsarten, 51 Fälle in 14 Fixture-Dateien, `-webkit-app-region` 12 Zeilen, `structuredClone` 3, Anchor-Positionierung in zwei Dateien. Die Abweichung vom Entwurf (128 statt 131) ist begründet. Änderungen an 76, 81, 93, 94 entsprechen dem Entwurf, kein fremdes Kriterium abgehakt, nichts auf resolved gesetzt, keine Tests oder Lint-Regeln geändert. `npm run check` grün (Exit 0).
