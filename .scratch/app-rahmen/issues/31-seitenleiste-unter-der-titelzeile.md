---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 31: Seitenleiste unter der Titelzeile wie im Klick-Dummy

**What to build:** Die Seitenleiste bekommt die ruhigere Form aus dem Klick-Dummy: Sie geht nahtlos in die Titelzeile über, die Reiter sind ein Schalter über die volle Breite, und Suche und Ordnerwechsel, die jetzt in der Titelzeile stehen, verschwinden aus ihr. Der Session-Baum bleibt, wie er ist.

**Type:** task

**Blocked by:** 28, 29

**Status:** resolved

## Was gebaut wird

- **Nahtlos nach oben:** Seitenleiste und linker Teil der Titelzeile sind eine Fläche (`--sidebar`), ohne Linie dazwischen. Zum Arbeitsbereich trennt der Tonwechsel (`--sidebar` zu `--base`); die Linie rechts der Seitenleiste entfällt, der Ziehgriff zum Verbreitern (`SidebarResizer`) bleibt und zeigt sich beim Überfahren.
- **Reiter:** Explorer und Sessions als ein Schalter über die volle Breite der Seitenleiste, wie im Dummy (eingelassene Fläche `--inset`, gewählter Reiter `--hover` und fett). Reihenfolge, Kürzel und Tastaturbedienung der Reiter bleiben wie heute (sessions/42). Der Knopf „Alle einklappen“ bleibt in derselben Zeile.
- **Was in die Titelzeile gewandert ist, fällt weg:** das Suchfeld „Datei suchen“ im Explorer (jetzt in der Titelzeile, 28), die Zeile mit dem Ordnernamen und „Ordner wechseln“ im Fuß (jetzt der Umschalter, 29).
- **Einklappen auch im breiten Fenster:** Der Knopf der Seitenleiste in der Titelzeile ist in jeder Breite da (heute nur bis 760 px). Im breiten Fenster klappt er die Seitenleiste ein und aus, wie im Dummy: Der Arbeitsbereich nimmt die volle Breite, der linke Teil der Titelzeile schrumpft auf seine Knöpfe, der Umschalter des Ordners rückt nach. Im schmalen Fenster öffnet er wie bisher die Schublade. Der Zustand bleibt gemerkt wie die Breite der Seitenleiste. Dazu ein Eintrag „Seitenleiste“ mit Häkchen unter „Ansicht“. Beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf.
- **Session-Baum bleibt:** `SessionTree.vue` mit seinen Gruppen, Subagents, Tickets, Kontextmenüs und Zeilen bleibt in Aufbau und Verhalten unverändert. Angeglichen wird nur, was ohnehin geteilt ist: Zeilenhöhe und Innenabstand der Zeilen beider Bäume (`:where(.side-panel) .row` in `App.vue`), passend zum Dummy (30 px, Abstand 8 px).

## Nicht in diesem Ticket

- Die flache Liste „Alle Sessions / Features / Aktiv / Beendet“ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.

## Abnahmekriterien

- [x] Seitenleiste und Titelzeile darüber sind eine Fläche ohne Linie; zum Arbeitsbereich trennt der Tonwechsel; Verbreitern geht weiter (Screenshot neben dem Dummy).
- [x] Die Reiter sind ein Schalter über die volle Breite; Kürzel, Pfeiltasten und `aria-selected` wie bisher (bestehende Tests grün).
- [x] Kein Suchfeld und keine Ordnerzeile mehr in der Seitenleiste; Datei suchen und Ordnerwechsel gehen über die Titelzeile und die Kürzel.
- [x] Session-Baum unverändert in Inhalt und Verhalten (bestehende Tests von `SessionTree` grün, unverändert).
- [x] Im breiten Fenster klappt der Knopf (und „Ansicht → Seitenleiste“) die Seitenleiste ein und aus; der Arbeitsbereich nutzt die volle Breite, die Titelzeile rückt nach; `aria-expanded` stimmt; der Zustand übersteht einen Neustart (Unit- und Komponententest).
- [x] Schmales Fenster: Die Seitenleiste als Schublade hat dieselbe Form.
- [x] `npm run check` grün.

## Comments

### 2026-12-08, Umsetzung (Agent)

`npm run check`: Typecheck, Lint, Unit-/Komponententests (3751 grün) und `quality` laufen durch; `npm ls` meldet im Worktree nur „extraneous“ (Junction auf `node_modules`, Worktree-Artefakt). `fallow` berichtet 2 Funde (`OrderedPair.vue`, `vue-eslint-parser`) und Komplexität, alles vor diesem Ticket vorhanden. Ein Lauf hatte einen Ausreißer in `branch-watch.test.ts` (zeitabhängig, nicht aus diesem Ticket), der zweite war grün.

**Aufbau:**
- Zustand „eingeklappt“: `main/sidebar-collapsed.ts` (wie `auto-save.ts`/`sidebar-width.ts`: `userData/settings.json`, Schlüssel `sidebarCollapsed`, gilt für alle Fenster), Vertrag `app.sidebarCollapsed`, `app.setSidebarCollapsed`, `app.sidebarCollapsedChanged`; Oberfläche in `stores/sidebar.ts` (`collapsed`, `setCollapsed`).
- Menü: „Ansicht → Seitenleiste“ (`sidebar-toggle`, Häkchen = Seitenleiste ist zu sehen, nur in einer Umgebung an). Der Klick schickt `app.sidebarToggleRequested` an das Fenster vorn, das dasselbe tut wie sein Knopf (breit: ein-/ausklappen, schmal: Schublade). Das Häkchen folgt dem gemerkten Stand: Electron legt es beim Klick selbst um, `syncSidebarMenuItem()` holt es zurück, bis das Fenster den neuen Stand meldet.
- `EnvironmentView.vue`: Klasse `side-closed` (Spalte 0, `aside` aus), Knopf/Menü über `drawer.toggle()`; Fokus geht beim Einklappen auf den Knopf (Watcher, auch wenn ein anderes Fenster einklappt); Strg+Umschalt+E/S klappen eine eingeklappte Leiste wieder auf; Ausklappen setzt den Fokus in den Baum wie die Schublade.
- `TitleBar.vue`: Knopf in jeder Breite, `aria-expanded` aus Schublade (schmal) oder Spalte (breit), linker Teil schrumpft auf seine Knöpfe (`side-closed`).
- `SidePanel.vue`/`FileExplorer.vue`: Reiter als Schalter über die volle Breite (`--inset`, gewählt `--hover` und fett), Suchfeld, Ordnerzeile und „Ordner wechseln“ samt Slot `folder-action` entfernt. `SidebarResizer`: Linie nur beim Überfahren. `border-right` der Seitenleiste entfällt.
- Zeilen: Höhe 30 px (`ROW_HEIGHT`, `SessionTreeRow.vue`), Abstand 8 px (`:where(.side-panel) .row` in `App.vue`). `SessionTree.vue` und seine Tests unverändert.

**Nicht geprüft / offen:**
- Keine Screenshots: Die App lässt sich ohne Ordnerdialog nicht in eine Umgebung bringen, die Oberfläche ließ sich hier nicht bedienen. Darum bleiben „Seitenleiste und Titelzeile eine Fläche (Screenshot neben dem Dummy)“, „Reiter als Schalter über die volle Breite“ (die Tastaturbedienung ist unverändert, die Form nur im CSS) und „Schmales Fenster: Schublade mit derselben Form“ ungehakt. Ein Review sollte die Optik gegen den Klick-Dummy ansehen.
- E2E nicht gelaufen. Angepasst nur die Stellen, die das Ticket entfernt (Test zu dateien/23, Tooltip „Ordner wechseln“). `switchFolder()` in `minimap.e2e.mjs` (Ordnerwechsel in den Abläufen zu Rückfrage und Fehlern) sucht weiter `button=Ordner wechseln` und stammt noch aus der Zeit vor 29; dort braucht es den Umschalter der Titelzeile. Kein neuer E2E für das Einklappen.
- Das Häkchen im echten nativen Menü nur über Tests der Vorlage und des Hauptprozess-Moduls (mit Fake für `Menu`) geprüft, nicht im laufenden Electron.

2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht. Geschlossen. Nachtrag auf Wunsch des Nutzers: Die Seitenleiste bekommt doch eine Linie rechts (`border-right: 1px solid var(--line)`), die in der Titelzeile über ihr weiterläuft, damit sie nahtlos an die Linie unter der Titelzeile anschließt. Das ersetzt „die Linie rechts der Seitenleiste entfällt“.
