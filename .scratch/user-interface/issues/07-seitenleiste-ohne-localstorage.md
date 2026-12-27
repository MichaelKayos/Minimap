---
stage: verify
---

# 07: Zustand der Seitenleiste aus `localStorage` in die App-Daten

**Früher:** `technik/144`

**What to build:** `SidePanel.vue` hält Zustand in `localStorage`, als einzige Stelle der Oberfläche. Der Speicher der Webview hängt am Ursprung der Seite und unterscheidet sich je Engine; bei einem Wechsel des Ursprungs wäre der Zustand weg.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- `src/renderer/src/components/SidePanel.vue:59,71`.
- Über den Vertrag in die App-Daten, wie Breite und Einklappen der Seitenleiste (`sidebar-width.ts`, `sidebar-collapsed.ts`).
- Einmalige Übernahme des alten Werts beim ersten Start.
- Lint: `localStorage`, `sessionStorage` und `indexedDB` in `src/renderer` verbieten.

## Abnahmekriterien

- [x] Kein `localStorage` in `src/renderer` (Lint mit Test).
- [x] Der Zustand überlebt einen Neustart (Komponententest gegen den Fake; E2E-Stufe `fake`).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.3.
- 2026-12-09, umgesetzt (Branch `fund/technik-144`), Abweichungen vom Entwurf:
  - Dateinamen: Die Breite und das Einklappen liegen in `src/main/sidebar-width.ts` und `src/main/sidebar-collapsed.ts`; der neue Speicher ist `src/main/sidebar-tabs.ts` (Schlüssel `sidebarTabs` in `settings.json`, Vertrag `app.sidebarTabs` und `app.setSidebarTab` in `src/shared/contract/app.ts`). `SidePanel.vue` liegt bei den Zeilen 62 bis 78 (nicht 59,71). Der Zustand liegt im Store `src/renderer/src/stores/sidebar.ts`, weil Komponenten nichts schreiben (architecture/77).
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
- 2026-12-09, Nacharbeit nach dem Review (Bauen, Zustand 1060470 von `feature/fundament` als Basis):
  - Kriterium 2 abgehakt. Der E2E-Fall gibt es schon: „wechselt per Klick, Menü und Tastatur zwischen Explorer und Sessions und merkt den Reiter“ in `tests/e2e/session-baum.e2e.mjs`. Er wählt die Sessions, startet die App über `restartApp()` neu und prüft, dass der Reiter Sessions bleibt. Das Review hat ihn übersehen. Einen zweiten, gleichen Fall habe ich nicht ergänzt. Neu ist nur, dass er am Ende den Explorer wieder einstellt, damit die Fälle danach nicht betroffen sind.
  - Der tote Reset `localStorage.removeItem('minimap.sidebar.tab')` samt falschem Kommentar in `showOnlyStartPage` (`tests/e2e/minimap.e2e.mjs`) ist entfernt. Ein Reset über den Vertrag war nicht nötig: Der Fall, der den Reiter wechselt, stellt den Explorer am Ende wieder ein.
  - Ergebnisse (Linux): `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0; 443 Dateien, 4858 Tests bestanden, 15 übersprungen; fallow berichtet nur). `npm run quality:change -- --base feature/fundament`: „No issues in 2 changed files“. E2E mit Filter `--stage=fake`: „merkt den Reiter“ 1/1 bestanden, „öffnet die Umgebung einmal“ 1/1 bestanden (je nach Lauf vor und nach dem Rebase).
  - Nicht geprüft: die vollständige E2E-Stufe `fake` und die Stufe `real`, Windows, macOS, CI. Ob jeder andere Fall den Reiter so hinterlässt, dass der nächste beim Explorer beginnt, ist nur für die zwei oben geänderten Fälle belegt.
- 2026-12-09, Review (Nacharbeit 49c0fac): Das erste Review hat sich bei Kriterium 2 geirrt. Der Fall „wechselt per Klick, Menü und Tastatur … merkt den Reiter“ in `tests/e2e/session-baum.e2e.mjs` stammt aus cfa26a5 (sessions/42, vor der Umsetzung c6efd99), ruft `restartApp()` auf (`tests/e2e/support/harness.mjs`: `shutdown()` und `launch()`, neuer Prozess, gleiches Profil) und prüft danach, dass der Reiter Sessions ausgewählt und `#session-tree` sichtbar ist. Damit gilt Kriterium 2 für den E2E-Teil. Der tote Reset samt falschem Kommentar in `showOnlyStartPage` ist entfernt; in `tests/e2e` bleibt kein Verweis auf `minimap.sidebar.tab` oder `removeItem`. Der Fall stellt am Ende den Explorer wieder ein; der andere Fall in `minimap.e2e.mjs` (Zeilen 4786 bis 4791) endet ebenfalls beim Explorer. Die vollständige E2E-Bestätigung kommt vom Lauf des Koordinators am Ende der Welle.
