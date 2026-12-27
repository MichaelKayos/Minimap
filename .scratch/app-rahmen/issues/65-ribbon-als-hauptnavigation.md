---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 65: Ribbon als Hauptnavigation

**What to build:** Links neben der Seitenleiste steht das Ribbon mit den acht Bereichen und unten dem Knopf „Einstellungen“, 44 px breit, ausklappbar auf Symbol und Beschriftung. Es ersetzt den Umschalter „Work | Dateien | Worktrees | Studio“ und die Zeilen über dem Session-Baum; ein Bereich wechselt den Inhalt der Seitenleiste und zeigt seine Seite im Hauptbereich.

**Type:** task

**Blocked by:** 64

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 1, 2, 4, 5, 15 und 16; Verhalten im Clickdummy Variante D (`ribbon()` und `ACTIONS.area` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html)). Stand 2026-12-14:

- `components/frame/SidePanel.vue` (317 Zeilen) trägt oben den Umschalter (`role="tablist"`, `#sidebar-tab-<reiter>`, rovender Tabindex, Pfeile links und rechts) und darunter vier `tabpanel`, alle eingehängt, sichtbar per `v-show`.
- `components/frame/SidebarViews.vue` steht im Reiter „Work“ über dem Baum (Slot `above-tree` von `SessionTree.vue`): Zeilen Workspace, Alle Sessions, Feature Backlog, Workflows (mit bis zu drei laufenden Läufen), Inbox, je mit Zahl und Plus; `aria-current="page"` aus `mainView.page`.
- `components/frame/EnvironmentView.vue` (460 Zeilen, nahe an `max-lines`) legt das Raster `'explorer workspace right'` an und hängt `SidePanel` in `<aside id="environment-explorer">`. Einklappen im breiten Fenster: `stores/sidebar.ts` (`collapsed`, `setCollapsed`, Einstellung `sidebarCollapsed`); im Studio unter 1440 px klappt die Seitenleiste für sich ein (`frame/studio-layout.ts`). Im Fokusmodus (`stores/document-focus.ts`) ist sie zu.
- Die Seiten öffnen über `composables/use-sidebar-actions.ts`; welche Seite der Hauptbereich zeigt, sagt `stores/view.ts` (`page`, `view.kind`, `workflowView`).
- Symbole in `components/ui/AppIcon.vue`; Inbox, Workflows, Studio und Filtern sind im Clickdummy neu gezeichnet.
- E2E greift über den Helfer `sidebarTab(name)` (`#sidebar-tab-<name>`, `tests/e2e/fake/support/shared.mjs`) in 15 Dateien unter `tests/e2e/fake/` auf den Umschalter zu.
- Eine Seite für Einstellungen gibt es nicht (`frame/pages.ts`: `simplePages` sind `archive`, `ended`, `inbox`, `studio`); das Zahnrad in der Titelzeile (`TitleBar.vue`) öffnet den Dialog „Anbieter“. Rezept für eine neue Seite: `docs/howto/ansicht-im-hauptbereich.md`.
- `docs/user-flows.md` Abschnitt 16a und die Tastentabelle beschreiben noch „Explorer | Sessions“.

## Was gebaut wird

1. **Ribbon** als eigene Komponente (etwa `components/frame/AppRibbon.vue`), links von der Seitenleiste, eigene Spalte im Raster von `EnvironmentView.vue`:
   - `nav` mit Namen „Bereiche“, die acht Bereiche aus 64 als Knöpfe mit Symbol, `aria-current="true"` am gewählten, Name im Tooltip und, wo es eins gibt, das Kürzel (`aria-keyshortcuts`); nur Dateien, Sessions und Feature Backlog haben eins (Entscheidung 16).
   - Unten, abgesetzt von den Bereichen: „Einstellungen“ (Symbol `settings`) und Ein-/Ausklappen.
   - Eingeklappt 44 px, Symbol mittig; ausgeklappt Symbol und Beschriftung, alle Zeilen gleich hoch. Ein-/Ausklappen unten im Ribbon, gemerkt als neue Einstellung (etwa `ribbonExpanded`, für alle Ordner).
   - Tastatur: ein Tabstopp; Pfeil hoch und runter, Pos1 und Ende mit rovendem Tabindex über alle Knöpfe, auch Einstellungen und Ein-/Ausklappen (wie `.ribbon-item` im Clickdummy); Enter und Leertaste wählen.
2. **Bereich wählen:**
   - Ein anderer Bereich: Seitenleiste zeigt seinen Inhalt, ist sie eingeklappt, klappt sie aus; hat der Bereich eine Übersichtsseite, zeigt der Hauptbereich sie.
   - Der gewählte Bereich: klappt die Seitenleiste ein und wieder aus (Entscheidung 4), gemerkt wie heute über `sidebarCollapsed`.
   - Öffnet der Hauptbereich eine Seite eines anderen Bereichs mit Seite (etwa über „Gehe zu“, Suche oder Zurück), folgt der gewählte Bereich, solange der gewählte selbst eine Seite hat (`syncPlaceFromPage` im Clickdummy). Dateien und Worktrees bleiben stehen.
   - Gemerkt je Ordner in `sidebarTabs`; ohne gemerkten Wert jetzt Workspace.
3. **Seitenleiste:** Umschalter und `SidebarViews.vue` fallen weg. Sessions zeigt den Baum, Dateien den Explorer, Worktrees und Studio ihre Listen. Workspace, Feature Backlog, Inbox und Workflows haben bis 70 und 71 eine leere Seitenleiste. Die Plus-Knöpfe der alten Zeilen kommen mit 66 in die Kopfzeile.
4. **Knopf „Einstellungen“** (Entscheidung 15): öffnet im Hauptbereich die Seite „Einstellungen“. Dieses Ticket legt sie nur an: Name `settings` in `simplePages` (`frame/pages.ts`), Komponente in `MainPages.vue` mit der Überschrift `h1` „Einstellungen“ und sonst leer; den Inhalt baut 75. Solange die Seite steht, trägt der Knopf `aria-current="page"`; der gewählte Bereich behält `aria-current="true"` und seine Seitenleiste (bis 75 dort die Gliederung der Seite zeigt). Der Knopf klappt die Seitenleiste nicht ein oder aus. Das Zahnrad der Titelzeile bleibt in diesem Ticket, wie es ist; es entfällt mit 76.
5. **Grenzfälle:** Das Ribbon bleibt, wenn die Seitenleiste eingeklappt ist und wenn das Studio sie unter 1440 px einklappt. Im Fokusmodus verschwindet es mit der Seitenleiste. Das schmale Fenster regelt 68.
6. **Doku:** `docs/user-flows.md` 16a und Tastentabelle, `GLOSSARY.md` (**Session-Baum**, **Feature Backlog**: „Reiter“ wird Bereich im Ribbon, „Work“ heißt „Sessions“).

## Abnahmekriterien

- [x] Das Ribbon zeigt die acht Bereiche in der Reihenfolge der Spec, darunter Einstellungen und Ein-/Ausklappen, eingeklappt 44 px breit mit mittigem Symbol, ausgeklappt mit Beschriftung; der Zustand bleibt über einen Neustart (Unit-Test der Komponente und des Stores)
- [x] „Einstellungen“ öffnet die Seite `settings` im Hauptbereich (Überschrift „Einstellungen“, bekommt den Fokus); solange sie steht, trägt der Knopf `aria-current="page"`, der gewählte Bereich und die Seitenleiste bleiben; Zurück und Vor kennen die Seite (Unit-Test der Komponente und `tests/unit/renderer/src/frame/pages.test.ts`)
- [x] Klick auf einen anderen Bereich wechselt den Inhalt der Seitenleiste, klappt sie aus und zeigt seine Übersichtsseite, wo es eine gibt; Klick auf den gewählten Bereich klappt die Seitenleiste ein und aus (Unit-Test)
- [ ] Der Bereich folgt einer Seite, die anders geöffnet wurde (Mod+Shift+F, Zurück, Suche), außer Dateien und Worktrees sind gewählt (Unit-Test)
- [x] Der Bereich ist je Ordner gemerkt; ein gemerktes `explorer`, `sessions`, `worktrees` oder `studio` öffnet Dateien, Sessions, Worktrees oder Studio (Unit-Test)
- [x] Tastatur: ein Tabstopp, Pfeil hoch und runter, Pos1 und Ende über alle Knöpfe einschließlich Einstellungen und Ein-/Ausklappen, Enter und Leertaste; Vorleser hören Name, „aktuell“ und das Kürzel, wo es eins gibt (Unit-Test der Rollen und Attribute)
- [x] Umschalter und `SidebarViews.vue` sind entfernt, ohne toten Code (fallow); `SidePanel.vue`, `EnvironmentView.vue` bleiben unter `max-lines`
- [x] Alle Texte im Katalog de und en („Bereiche“, „Einstellungen“, „Leiste ausklappen“, „Leiste einklappen“), keine erklärenden Hinweissätze
- [x] Der Helfer `sidebarTab` in `tests/e2e/fake/support/shared.mjs` geht über das Ribbon; die 15 E2E-Dateien, die ihn nutzen, laufen grün; ein neuer E2E-Fall wählt einen Bereich per Tastatur und klappt die Seitenleiste über den gewählten Bereich ein und aus
- [x] `docs/user-flows.md` und `GLOSSARY.md` beschreiben Ribbon und Bereiche statt Reiter
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 2 auf `feature/app-rahmen-seitenleiste` (5d3be7991, e417d9672, 0b692cc2e, 740364046), Prüfung am Ende. Breite 44 px und mittiges Symbol nur in E2E oder per Bild prüfbar; Workspace folgt bewusst keiner Seite (siehe Bericht).
- 2026-12-14, Entscheidung des Nutzers: Mit dem Ribbon zeigt das Raster zwei Spalten erst ab 1244 px Fensterbreite (vorher 1200 px). Kachelgröße (sessions/33) und Breite der Seitenleiste bleiben; der E2E-Fall 05c misst bei 1244 × 800.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege. Offen: Kriterium „Der Bereich folgt einer Seite“ nur teilweise – Workspace folgt bewusst keiner Seite (siehe Kommentar des Baus); bitte entscheiden.
