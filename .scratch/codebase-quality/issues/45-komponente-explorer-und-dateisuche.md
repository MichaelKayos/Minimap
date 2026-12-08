# 45: Explorer und Dateisuche als Komponenten prüfen

**What to build:** `FileExplorer.vue` und `FileSearch.vue` haben Komponententests; von den Explorer- und Suchfällen bleiben ein Lösch-, ein Dialog- und ein Suchfall im Smoke.

**Type:** task

**Blocked by:** 40, 44

**Status:** needs-triage

## Abnahmekriterien

- [ ] `FileExplorer.test.ts`: „Alle zuklappen“ (646), Ziehen-Hinweis und Fußleiste (676), Klick- und Mehrfachauswahl mit Umschalt und Strg, Entf, Cursor nach dem Löschen (722), markierte Dateien in Baumreihenfolge an „Neue Session mit Datei…“ (5098), versteckte Einträge mit Tooltip (6486), „Ordner ist leer“ (7028).
- [ ] `FileSearch.test.ts`: Lupe fokussiert, Enter öffnet (6474), Pfeile und „Keine Datei passt.“ (6516), Esc schließt nur die Suche, Klick auf den Hinweis behält den Fokus (6543), die Markierung ruft `scrollIntoView` (6577).
- [ ] E2E: 676, 5098, 6486, 6516, 6543, 6577, 7028 entfernt; 646, 722, 6474 gekürzt (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Das echte Ziehen aus dem Baum bleibt in den Smoke-Fällen 1015 und 4886.
