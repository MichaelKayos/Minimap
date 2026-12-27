# 03: `stores/terminals.ts`: Platzieren von Sessions in Feldern abtrennen

**What to build:** Die Wege, die eine Session in ein Feld bringen oder daraus nehmen, ziehen aus `stores/terminals.ts` in einen eigenen Store; `terminals.ts` behält Anhängen, Aufbau und Wiederaufnehmen.

**Type:** task

**Status:** needs-triage

## Befund

- `src/renderer/src/stores/terminals.ts:342-441`: `open`, `backToGrid`, `openable`, `contentFor`, `openSessionAt`, `replaceWithSession`, `openSessionInto`, `openSessionBeside`, `closePane`, `openSession`, `switchSession` legen fest, in welches Feld eine Session kommt. Daneben stehen Anhängen und Aufbau (`resume` ab `:453`, `builds`, `typeAhead`, `retryAttach`, `detach`, `fail`) und das Folgen der Leseansichten bei Umbenennen (`:241-340`).
- Die Datei ist die meistgeänderte der Oberfläche: 116 Commits seit 2026-10-18. Sie liegt mit etwa 396 Codezeilen 4 Zeilen unter der Grenze von ESLint.
- `stores/terminals.ts:545`: 44 Mitglieder, 37 Importeure, 7 andere Stores als Abhängigkeit.
- architecture/97 hat den Store schon einmal geteilt (in der Prüfspalte); seitdem ist er wieder an die Grenze gewachsen.

## Abnahmekriterien

- [ ] Ein neuer Store (Name im Ticket festgehalten) hält das Platzieren von Sessions in Feldern; `terminals.ts` kennt ihn nicht oder nur in eine Richtung, ohne Kreis.
  - Prüfung: standard · Importe beider Dateien zeigen eine Richtung · manual
- [ ] `stores/terminals.ts` liegt unter 300 Codezeilen.
  - Prüfung: standard · Zählung im Kommentar · manual
- [ ] Verhalten unverändert: Tests ändern sich nur in Importen und im Store, an dem ein Mitglied hängt.
  - Prüfung: standard · Diff der Tests zeigt nur Importe und Store-Namen · manual
- [ ] `npm run check` und der E2E-Kern sind grün; `npm run quality:change` meldet nichts Neues.
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual

## Comments
