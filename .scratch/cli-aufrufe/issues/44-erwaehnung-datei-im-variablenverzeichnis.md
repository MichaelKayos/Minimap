---
stage: ready
---

# 44: Erwähnung `@pfad` der Variable `datei` im Variablenverzeichnis

**What to build:** Die Erwähnung `@pfad` für die Vorlagenvariable `datei`/`file` der freien Session entsteht im Resolver des Variablenverzeichnisses (`src/shared/template-variables/`) aus den Pfaden, nicht mehr fertig im Renderer, sodass jeder Anbieter und jeder Aufrufer sie gleich bekommt. Folgeticket von 34, Kriterium 1 (Nutzerentscheidung 2026-12-23).

**Type:** task

**Blocked by:** 34

**Status:** ready-for-agent

## Einstiegspunkte (Stand `origin/main` 2c058952d)

- `src/shared/template-variables/ticket.ts:8-16`: Eintrag `file` (`datei`/`file`); der Resolver gibt in der freien Session `file` unverändert zurück, die Erwähnung kommt fertig herein.
- `src/shared/template-variables/types.ts:88`: `file?: string` im Kontext der Auflösung.
- `src/shared/workflow/prompt.ts:216-222`: `freeSessionPrompt(text, file, texts)` nimmt die fertige Erwähnung als `file`.
- `src/renderer/src/terminal/mention.ts:36-84`: `fileMention`, `entryMention`, `sessionFiles`, die Regeln der Schreibweise (`@pfad`, `@"pfad"`, `./` vor `~` und `agent-`, Abweisen unsicherer Namen); sie importieren nur aus `src/shared/terminal/shell-quote.ts`.
- `src/renderer/src/stores/entry-menu.ts:158-167`: `entryNewSessionChosen` verbindet die Erwähnungen mit Leerzeichen (`mention: files.map(…).join(' ')`).
- `src/renderer/src/stores/dialogs.ts:49`: Dialog `file-session` mit `paths` und `mention`.
- `src/renderer/src/components/dialogs/EnvironmentDialogs.vue:72-80` (`continueWithFile`) und `src/renderer/src/stores/workflow-templates.ts:81`: geben die Erwähnung als `file` an `promptOf`/`freeSessionPrompt`.
- Tests: `tests/unit/shared/template-variables/registry.test.ts`, `substitute.test.ts`, `tests/unit/renderer/src/terminal/mention.node.test.ts`, `tests/unit/shared/workflow/board.prompts.test.ts`, `builtin-templates.test.ts`.

## Abnahmekriterien

- [ ] Die Regeln der Schreibweise (`fileMention`, `entryMention`) liegen in `src/shared/` (etwa `src/shared/terminal/mention.ts`) und werden aus dem Renderer von dort genommen; das Ziehen aufs Terminal und „In Session einfügen“ ergeben dieselbe Erwähnung wie heute.
  - Prüfung: standard · bestehende Tests von `mention.ts` ohne Änderung der Erwartung grün, an den neuen Ort gezogen · manual
- [ ] Der Kontext der freien Session trägt die Pfade (`files: readonly string[]`, in der Reihenfolge des Baums) statt der fertigen Erwähnung; der Resolver von `file` baut daraus die Erwähnungen, durch Leerzeichen getrennt (`@a @b`), und lässt Pfade ohne gültige Schreibweise weg wie heute `sessionFiles`.
  - Prüfung: standard · Unit-Test im Verzeichnis: ein Pfad, mehrere Pfade, Pfad mit Leerzeichen (`@"…"`), Pfad mit `~`, unsicherer Name fällt weg · manual
- [ ] Im Ticket bleibt `datei` der Pfad des Tickets (Kontext `ticket-session`), unverändert.
  - Prüfung: standard · `builtin-templates.test.ts`, `board.prompts.test.ts` ohne Änderung der Erwartung grün · manual
- [ ] Der Renderer baut keine Erwähnung mehr für den Prompt: `entry-menu.ts`, `dialogs.ts`, `EnvironmentDialogs.vue` und `workflow-templates.ts` geben Pfade weiter; `freeSessionPrompt` nimmt Pfade. Das Ergebnis für eine und mehrere Dateien bleibt Zeichen für Zeichen wie heute (Erwähnung an der Stelle von `{{datei}}`, sonst am Anfang; ohne Vorlage die Erwähnung mit Leerzeichen).
  - Prüfung: standard · Tests von `freeSessionPrompt` und „Neue Session mit Datei…“ ohne Änderung der Erwartung grün · manual
- [ ] Jeder Anbieter bekommt dieselbe Erwähnung: die Vorlage wird vor der Wahl des Anbieters gefüllt, und die Schreibweise ist die eine aus `src/shared/` (heute die von Claude, `@pfad`); ein Anbieter, der eine andere bräuchte, ist nicht Teil dieses Tickets und wird unter `## Comments` genannt, falls er auffällt.
  - Prüfung: review · Suche im Code nach Erwähnungen außerhalb von `src/shared/` · manual

## Comments
