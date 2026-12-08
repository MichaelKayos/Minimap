# 44: Explorer und Dateisuche: Hauptprozess und Store mit Vitest prüfen

**What to build:** Dateiwächter, Dateiliste der Suche, das Öffnen von Programmen, die Rückfragen beim Löschen, die Sperre der Suche und die Tippsuche im Baum haben Unit-Tests ohne DOM; drei E2E-Fälle sind entfernt.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/main/explorer/watch.test.ts` (neu, Temp-Ordner wie `canvas-watch.test.ts`, Ereignis gefakt statt gewartet): Der Baum folgt dem Dateisystem (646).
- [ ] `src/main/explorer/file-search.test.ts` (neu): `.git` und `node_modules` kommen in die Liste, Inhalte nicht (6516).
- [ ] `src/main/explorer/open-entry.test.ts` erweitert: `.bat` fragt mit Text, Knopfreihenfolge, `defaultId` und `cancelId` (5403).
- [ ] `src/renderer/src/stores/deleting.test.ts` erweitert: Zweitfrage und Hinweise beim Löschen von Ordnern und Canvas (816).
- [ ] `src/renderer/src/stores/terminals.test.ts`: Die Suche öffnet sich nicht über einem Dialog (6561).
- [ ] Tippsuche und PageUp/PageDown aus `FileExplorer.vue` in eine `.ts`-Funktion gezogen und getestet (676).
- [ ] E2E: 816, 5403, 6561 entfernt.
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die übrigen Explorer- und Suchfälle entfernt Ticket 45. Das Herausziehen der Tippsuche ändert App-Code; Ticket 15 (Komplexität Explorer und Canvas) arbeitet ebenfalls an `FileExplorer.vue`, also abstimmen. Dateiwächter-Tests mit gefaktem Ereignis, nicht mit echter Wartezeit (vgl. die wackeligen Unit-Tests `dateien/21`, `integrationen/03`).
