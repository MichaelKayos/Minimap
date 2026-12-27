---
description: "Welche fallow-Befunde sind echt, welche Fehlalarme, welche Schwellen gelten, und welche Aufräum-Tickets folgen daraus?"
---

# 12: fallow-Befunde sichten und in Aufräum-Tickets teilen

**Früher:** `codebase-quality/05`

**Type:** grilling

**Blocked by:** 10

**Status:** resolved

## Abnahmekriterien

- [x] Jeder Befund aus dem Bericht unter `research/fallow/` ist mit dem Nutzer eingeordnet: echt, Fehlalarm (in der fallow-Konfiguration ausgenommen) oder bewusst behalten.
- [ ] Die Schwellen für Duplikate und Komplexität sind mit dem Nutzer festgelegt und stehen in der fallow-Konfiguration und in `../spec.md`.
- [x] Die echten Befunde sind in Aufräum-Tickets ab 07 aufgeteilt (nach Analyse oder Bereich des Codes).
- [x] Ticket testarchitektur/56 listet diese Aufräum-Tickets unter `**Blocked by:**`.

## Comments

### Entscheidungen

1. **devDependencies in Produktion (12):** Fehlalarm für dieses Projekt. Vite bündelt die Oberfläche; die Pakete bleiben `devDependencies`, damit electron-builder sie nicht ein zweites Mal einpackt. fallow wird gesagt, dass genau diese Pakete gebündelt werden. Echter Befund dahinter: `@vue-flow/background`, `@vue-flow/core` und `@vue-flow/node-resizer` fehlen in `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`), ihre Lizenz fehlt damit vermutlich in der App. Aufräum-Ticket: Liste ergänzen und ein Test, der die Liste gegen die tatsächlich gebündelten Pakete prüft.
2. **Ungenutzte Exporte (49) und Typ-Exporte (108):** alles aufräumen. Überflüssiges `export` entfernen, wirklich ungenutzten Code löschen, ungenutzte Re-Exporte auch aus den `index.ts` der Adapter entfernen (bei Bedarf kommen sie wieder). Keine Ausnahme in fallow.
3. **Ungenutzte Store-Mitglieder (4):** wie 2., entfernen (`useTerminalsStore.showFileBeside`, `useWorkflowStore.conflict`, `.sessionsOf`, `.phaseOf`).
4. **Doppelte Exporte (15):** Die 10 i18n-Kataloge (`src/shared/i18n/de|en/*`) sind Absicht und werden in fallow ausgenommen. `TerminalSize` gibt es nur noch in `src/shared/terminal.ts`. Die fünf gleichnamigen Exporte mit verschiedener Bedeutung werden so umbenannt, dass der Name sagt, was sie sind: `hashOf` (sha256 von Text in `canvas-file.ts`, sha1 von Bytes in `preview.ts`), `SaveResult` (Canvas / Editor), `statusWord` (Session-Status / Markdown-Statuszeile), `currentLanguage` (main / shared), `uiErrorReport` (Funktion / valibot-Schema).
5. **Duplikate (53 Klon-Gruppen, 1,9 % der Zeilen):** fallow-Standardschwelle bleibt (mindestens 5 Zeilen / 50 Tokens). Tests (`**/*.test.ts`, `tests/**`) sind von der Duplikat-Prüfung ausgenommen (25 Gruppen). Aufgeräumt werden die 28 Gruppen in Vue (12 CSS, 7 Template, 2 Script; etwa die Dialog-Stile als gemeinsame Stile) und im übrigen Code (7 kleine in `platform/unix.ts`, `workflow/write.ts`, `workflow/markdown.ts` und drei Messskripten).
6. **Komplexität (227 über Schwelle):** 171 davon sind nur CRAP-Befunde, und CRAP beruht ohne Coverage auf einer Schätzung aus dem Modulgraphen. Entscheidung: CRAP bekommt echte Coverage (`@vitest/coverage-v8`, Coverage in `npm run check`, an fallow per `--coverage`). Welche CRAP-Befunde danach bleiben, wird neu gezählt und aufgeteilt. Zyklomatisch 20 und kognitiv 15 bleiben fallow-Standard; die 56 echten Komplexitätsbefunde (25 Vue-Templates, 31 Funktionen) werden nach Bereich aufgeräumt: Workflow-Board 21, Explorer/Canvas 15, Rest 20 (inkl. 2 Terminal). Bekannte Grenze: Pfade, die nur E2E prüft, zählen auch mit Coverage als ungetestet.

## Answer

Jede Befundgruppe ist mit dem Nutzer eingeordnet (Entscheidungen 1–6 oben). Die Schwellen stehen in `../spec.md` („Schwellen“); in die fallow-Konfiguration kommen sie mit Ticket 14, darum ist das zweite Kriterium nicht abgehakt. Aufräum-Tickets:

- 07: fallow-Konfiguration nach der Sichtung
- 08: Lizenzliste: gebündelte Pakete vollständig und geprüft
- 09: Ungenutzte Exporte, Typ-Exporte und Store-Mitglieder entfernen
- 10: Doppelte Exporte: zusammenführen und eindeutig benennen
- 11: Duplikate in Vue-Komponenten auflösen
- 12: Duplikate im übrigen Code auflösen
- 13: Echte Coverage für fallow (blockiert von 07)
- 14–16: Komplexität senken (Workflow-Board, Explorer/Canvas, Rest)
- 17: CRAP-Befunde mit echter Coverage sichten (blockiert von 13)

Ticket 13 ist von 07–17 blockiert.
