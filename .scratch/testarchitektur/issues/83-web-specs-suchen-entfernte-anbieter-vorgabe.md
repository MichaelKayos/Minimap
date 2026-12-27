---
stage: verify
---

# 83: Web-Specs suchen die entfernte Beschriftung „Für alle Ordner“

**What to build:** `tests/web/gemini-provider.web.mjs`, `native-overview.web.mjs` und `native-worktree.web.mjs` warten auf die Auswahl `Für alle Ordner` in den Anbietereinstellungen; app-rahmen/86 hat die Beschriftung entfernt, darum scheitern sie auf allen Systemen nach 30 s.

**Type:** bug

**Status:** needs-triage

## Was passiert

`tests/web/gemini-provider.web.mjs`, `native-overview.web.mjs` und `native-worktree.web.mjs` warten auf die Auswahl `Für alle Ordner` in den Anbietereinstellungen; app-rahmen/86 hat die Beschriftung entfernt, darum scheitern sie auf allen Systemen nach 30 s.

Nachtlauf vom 2026-12-19 (GitHub-Issue [#251](https://github.com/MichaelKayos/Minimap/issues/251), Duplikate #252, #253, #260, #261 und #159 „Rauchtest im Browser (macOS)“ geschlossen):

- [Flake-Lauf 50462009922](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922), Gruppe web unter Windows und macOS (chromium und webkit), 5 von 5: `locator.selectOption: Test timeout` beim Warten auf `getByRole('combobox', { name: 'Für alle Ordner', exact: true })`.
- `7b5491655` (app-rahmen/86) löschte `global: 'Für alle Ordner'` und `folder: 'Für diesen Ordner'` aus `src/shared/i18n/*/provider-settings.ts`; die Web-Specs blieben.

## Was passieren sollte

Die drei Specs finden die Vorgabe des Anbieters über die Beschriftung, die die Oberfläche heute trägt (ohne Text außerhalb des Katalogs), und laufen grün.

## Abnahmekriterien

- [x] `npm run test:web` läuft für `gemini-provider`, `native-overview` und `native-worktree` grün, unter chromium und webkit.
  - Prüfung: standard · Ausgabe unter `## Comments` · manual
- [x] Die Specs nennen keine Beschriftung, die im Katalog `src/shared/i18n/` nicht mehr steht.
  - Prüfung: standard · Diff von `tests/web` · manual

## Comments

- 2026-12-19: Umgesetzt. Die drei Specs wählen die Vorgabe über die Zeile `[data-setting="default-provider"] select`; Speichern und `.saved` entfallen, weil die Seite seit app-rahmen/86 sofort speichert. `native-overview` prüft den Programmpfad im Abschnitt `connections`. Lokal (Windows, chromium, eigener Server auf Port 5199): `gemini-provider`, `native-overview` (2) und `native-worktree` (2) grün. WebKit nur in der CI.
- 2026-12-20: CI grün in [PR #264, Lauf 50518762872](https://github.com/MichaelKayos/Minimap/actions/runs/50518762872) (der Rauchtest im Browser läuft dort nicht). WebKit lokal unter Windows (Port 5199): `gemini-provider`, `native-overview` (2) und `native-worktree` (2) grün; der erste Fall von `native-overview` riss mit zwei Workern unter Last sein Budget von 30 s, allein grün in 21,9 s. Gemerged mit `5ff8708a3`. Die Specs nennen nur noch `[data-setting="default-provider"]`, keine Beschriftung.
- 2026-12-20: In der CI grün: „Rauchtest im Browser (macOS)“ (Chromium und WebKit) im Lauf von Hand auf `main` mit `systeme: alle`, [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922).
- 2026-12-19, Ticket: `testarchitektur/83` (auch für #252, #253, #260, #261, #159). ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/251#issuecomment-7869228462))
