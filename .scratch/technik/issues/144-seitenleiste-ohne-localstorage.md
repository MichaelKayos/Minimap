---
stage: build
---

# 144: Zustand der Seitenleiste aus `localStorage` in die App-Daten

**What to build:** `SidePanel.vue` hält Zustand in `localStorage`, als einzige Stelle der Oberfläche. Der Speicher der Webview hängt am Ursprung der Seite und unterscheidet sich je Engine; bei einem Wechsel des Ursprungs wäre der Zustand weg.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.3. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- `src/renderer/src/components/SidePanel.vue:59,71`.
- Über den Vertrag in die App-Daten, wie Breite und Einklappen der Seitenleiste (`sidebar-width.ts`, `sidebar-collapsed.ts`).
- Einmalige Übernahme des alten Werts beim ersten Start.
- Lint: `localStorage`, `sessionStorage` und `indexedDB` in `src/renderer` verbieten.

## Abnahmekriterien

- [x] Kein `localStorage` in `src/renderer` (Lint mit Test).
- [ ] Der Zustand überlebt einen Neustart (Komponententest gegen den Fake; E2E-Stufe `fake`).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.3.
- 2026-12-09, umgesetzt (Branch `fund/technik-144`), Abweichungen vom Entwurf:
  - Dateinamen: Die Breite und das Einklappen liegen in `src/main/sidebar-width.ts` und `src/main/sidebar-collapsed.ts`; der neue Speicher ist `src/main/sidebar-tabs.ts` (Schlüssel `sidebarTabs` in `settings.json`, Vertrag `app.sidebarTabs` und `app.setSidebarTab` in `src/shared/contract/app.ts`). `SidePanel.vue` liegt bei den Zeilen 62 bis 78 (nicht 59,71). Der Zustand liegt im Store `src/renderer/src/stores/sidebar.ts`, weil Komponenten nichts schreiben (technik/138).
  - Keine einmalige Übernahme des alten `localStorage`-Werts: Die Oberfläche darf den alten Wert nicht mehr lesen (Lint-Regel), und der Hauptprozess kann den Speicher des Webview nicht lesen. Folge: Die Reiter je Ordner sind nach dem Umstieg einmal wieder auf Explorer. Das ist eine bewusste Entscheidung, keine Fehlstelle.
  - Lint: `localStorage`, `sessionStorage` und `indexedDB` stehen in `rendererGlobals` (`eslint.config.js`), gelten damit auch für `window.`, `globalThis.` und `self.`. Test: `tests/lint/speicher-der-oberflaeche.test.ts`.
  - Unit-Tests gegen den Fake: `tests/unit/main/sidebar-tabs.test.ts` (Neustart über frisches Modul), `tests/unit/renderer/src/stores/sidebar.test.ts` (Neustart im Store), `tests/unit/renderer/src/components/SidePanel.test.ts` (liest den Reiter vom Hauptprozess).
- Offen: Das Kriterium zum Neustart verlangt auch die E2E-Stufe `fake`. Die ist nicht gelaufen (Koordinator, einmal je Welle). Deshalb bleibt es unangehakt und die Spalte bleibt bei Bauen.
- Offen in `tests/e2e/minimap.e2e.mjs` (Zeile 381): Der Reset `localStorage.removeItem('minimap.sidebar.tab')` läuft jetzt ins Leere, weil der Reiter in den App-Daten liegt. E2E wurde nicht gestartet. Der Koordinator muss den Fall prüfen; der Reset braucht dann einen Weg über den Vertrag, sonst beginnt jeder Fall nicht zwingend beim Explorer.
- Offen, nicht in diesem Ticket: `tests/unit/renderer/src/components/FileExplorer.test.ts` (Zeile 24) ruft noch `localStorage.clear()` auf; die Oberfläche nutzt den Speicher dort nicht mehr. Tests sind von der Lint-Regel ausgenommen.
- Unbegrenzt: Die gemerkten Reiter wachsen je besuchtem Ordner; eine Obergrenze gibt es nicht. Für ein späteres Ticket.
- Ergebnisse nach dem Rebase auf `feature/fundament` (b7462ec): `VITEST_MAX_WORKERS=1 npm run check` grün (434 Dateien, 4692 Tests bestanden, 15 übersprungen; Fallow berichtet 52 Befunde, blockiert nicht). `npm run quality:change -- --base feature/fundament`: "No introduced issues in 13 changed files". Nicht geprüft: Windows, macOS, CI, E2E.
- 2026-12-09, Review: Lint-Regel (Mutation `localStorage.getItem('x')` in `stores/sidebar.ts`: eslint meldet, Lint-Test schlägt fehl), Vertrag (`folder` 1 bis 1000 Zeichen, `tab` als Picklist), Hauptprozess (ungültige Einträge und kaputte Datei fallen auf leer, Test vorhanden), Schreiben über den Store, die fünf genannten Testdateien (27 Tests) und das Weglassen der Übernahme (Ticket nennt sie nur im Entwurf; Begründung stimmig) halten. E2E der Welle bei 5b1443a grün. Es fehlt:
  - `tests/e2e/minimap.e2e.mjs` Zeile 381: Der Reset `localStorage.removeItem('minimap.sidebar.tab')` läuft ins Leere und steht als toter, irreführender Code in `showOnlyStartPage`; das Kommentar dort stimmt nicht mehr. Entfernen, oder den Reiter über den Vertrag zurücksetzen, damit jeder Fall wieder sicher beim Explorer beginnt (der Reiter bleibt jetzt in `settings.json` des Profils).
  - Kriterium 2 bleibt offen: Es gibt keinen E2E-Fall, der den Reiter über einen Neustart prüft; die Einheitstests allein erfüllen die Forderung "E2E-Stufe `fake`" nicht. Fall ergänzen (oder die Forderung im Ticket begründet auf die Einheitstests beschränken) und dann abhaken.
