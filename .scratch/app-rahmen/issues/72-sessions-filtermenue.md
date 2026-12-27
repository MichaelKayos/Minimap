---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 72: Sessions: Filtermenü als Symbolknopf

**What to build:** Im Bereich Sessions wird „Filtern“ ein Symbolknopf in der Kopfzeile, der ein Menü öffnet: Status mit vier Häkchen, dann Anbieter, Art und Konto mit je einer Wahl, je Eintrag die passende Anzahl. Ein gesetzter Filter steht als Chip unter der Kopfzeile und wirkt auf den Baum.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 7, 9 und 10 (Menü); README des Clickdummys, „Zum Durchklicken“ 5 und „Entscheidungen“ 5, 7, 9, 10; Clickdummy `filterMenu`, `filterLine`, `fitChip`, `activeFilterWords`, `dropHiddenFilters` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html). Stand 2026-12-14:

- Über dem Session-Baum steht heute `components/sessions/SessionFilters.vue` (`<details>` „Filtern“ / „Filter aktiv“ mit vier `<select>`: Anbieter, Art, Konto, Status, dazu „Gruppieren“ nur mit `grouping`). Dieselbe Komponente steht in `SessionOverview.vue` (mit „Gruppieren“), `SessionListPage.vue` (mit „Gruppieren“) und `SessionPicker.vue`.
- Der Zustand liegt je Fenster in `stores/session-filters.ts`: `selection` (`provider`, `kind`, `account`, `status` als **ein** Wert inklusive `unknown`), `group`, `active`, `accepts`, `acceptsShell`, `clear`. Geprüft wird in `sessions/session-identity.ts` (`matchesSession`, `matchesShell`; Unit-Test `tests/unit/renderer/src/sessions/session-identity.test.ts`). Der Baum filtert über `composables/use-session-nodes.ts` (`filters.accepts`) und `SessionTree.vue` (Shells über `acceptsShell`).
- Menümuster: `components/workflow/TicketStatusMenu.vue`, `.menu-item` und `.chip-button` in `styles/buttons.css`, Gruppen wie `NativeOptionMenu` in `components/sessions/NativeOptions.vue`, Trennlinie wie `components/ui/ContextMenu.vue`.
- Wörter im Katalog unter `providerSettings` (`src/shared/i18n/de/provider-settings.ts`): „Filtern“, „Filter aktiv“, „Filter löschen“, Status, Anbieter, Art, Konto, Alle, Unbekannt, Claude Code, Codex, Terminal, Chat; Statuswörter unter `status.session`.
- `SessionTree.vue` hat 449 Zeilen; das Menü gehört in eine eigene Komponente.

## Was gebaut wird

1. **Modell:** `selection.status` wird eine Menge von Status (keiner gewählt = alle). `matchesSession` prüft „einer davon“. Die anderen Nutzer von `SessionFilters.vue` (Seite Sessions, Liste, Auswahl) bleiben bedienbar: Ihr Status-`<select>` zeigt den Wert, wenn genau einer gewählt ist, sonst „Alle“, und setzt genau einen; `unknown` bleibt dort wählbar.
2. **Zählen (rein, ohne Vue):** Je Eintrag die Zahl der Sessions, die zu allen anderen gesetzten Gruppen passen und zu diesem Eintrag; die eigene Gruppe bleibt außen vor; „Alle“ zählt mit den anderen Gruppen (Entscheidung 10, facettiert). Gruppen Anbieter, Art und Konto erscheinen nur mit mindestens zwei vorkommenden Werten; beim Konto zählt „Unbekannt“ (ohne Kontonummer) mit. Ein gesetzter Wert einer Gruppe, die ausgeblendet wird, fällt weg.
3. **Knopf** in der Kopfzeile zwischen Plus und Alle zuklappen: Trichter-Symbol, `aria-haspopup="menu"`, `aria-expanded`; gesetzt in Akzentfarbe, Name „Filtern, Filter aktiv“.
4. **Menü** (eigene Komponente, etwa `SessionFilterMenu.vue`):
   - Reihenfolge Status, Anbieter, Art, Konto; Gruppe „Anzeige“ kommt mit 73.
   - Status als `menuitemcheckbox` (braucht dich, läuft, frei, beendet); Anbieter, Art, Konto als `menuitemradio` mit „Alle“ zuerst; je Eintrag die Zahl.
   - Bei gesetztem Filter „Filter löschen“ am Ende.
   - Tastatur: Enter, Leertaste oder Pfeil runter öffnen; Pfeile laufen über alle Gruppen und überspringen Überschriften und Linien; Leertaste und Enter haken an; Escape und Tab schließen und geben den Fokus an den Knopf; ein Klick daneben schließt.
   - Höher als der Platz bis zum Fensterrand: Die Liste rollt im Menü.
5. **Chip** unter der Kopfzeile auf der Linie bei 16 px: „Filter aktiv: …“ mit den Werten in der Reihenfolge des Menüs, so viele wie ganz hineinpassen, Rest „+n“; der volle Text im Namen; Kreuz löscht alle Filter. Für Konto ohne Nummer „Konto unbekannt“.
6. **Baum:** `SessionFilters.vue` über dem Baum entfällt. Wer „beendet“ wählt, sieht die beendeten gleich, ohne Zeile „n beendet“. Passt nichts: „Keine Sessions mit diesem Status.“, wenn nur der Status gesetzt ist, sonst „Keine Session passt zu den Filtern.“ (neu), je mit „Filter löschen“.
7. Ribbon und Titelzeile zählen weiter ungefiltert (69).

## Abnahmekriterien

- [x] `matchesSession` mit mehreren Status, facettierte Zahlen und das Ausblenden von Gruppen unter zwei Werten sind reine Funktionen mit Unit-Tests (Fälle aus dem Clickdummy: 9 und 60 Sessions, nur Claude Code im Terminal, Wert einer ausgeblendeten Gruppe fällt weg)
- [x] Das Menü zeigt Status, Anbieter, Art, Konto in dieser Reihenfolge mit Zahl je Eintrag; mit nur Claude Code im Terminal stehen nur Status (und ab 73 Anzeige) (Unit-Test)
- [x] Tastatur und Rollen wie oben: `menuitemcheckbox`, `menuitemradio`, Pfeile über Gruppen, Escape und Tab geben den Fokus an den Knopf, Klick daneben schließt (Unit-Test; E2E-Fall „Filter per Tastatur setzen und löschen“)
- [x] Gesetzter Filter: Symbol in Akzentfarbe, Name mit „Filter aktiv“, Chip mit Werten und „+n“, Kreuz löscht (Unit-Test)
- [x] Der Baum zeigt nur passende Sessions; „beendet“ zeigt die beendeten ohne Sammelzeile; leerer Treffer mit dem passenden Satz und „Filter löschen“ (Unit-Test in `SessionTree.test.ts` oder neuem Test)
- [ ] Seite Sessions, Liste und Auswahl filtern weiter wie vorher; ihr Status-`<select>` arbeitet mit der Menge (bestehende Tests grün, ein neuer Fall für zwei gewählte Status)
- [x] Neue Wörter („Konto unbekannt“, „Keine Session passt zu den Filtern.“) im Katalog de und en; keine Hinweissätze
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 4 auf `feature/app-rahmen-seitenleiste` (15a0ba42e, 0a9bafec4, 5594e4f59, 12757b4fd), Prüfung am Ende. E2E 22f geschrieben, lokal nicht gelaufen (Speicher), läuft in der Prüfung am Ende.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege. Offen: Kriterium zum Status-`<select>` entfällt – nach dem Review (14e64ceea, 475202218) filtern Beendet, Archiv und Auswahl nicht mehr nach Status, der Select ist weg.
