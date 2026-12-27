# Assessment A: Design-Review, Clickdummy „Einstellungen neu“ (app-rahmen/83)

Method: I read the plan, README, DESIGN.md, PRODUCT.md, the rubric and every draft file. I ran Playwright on `dist/clickdummy.html` with the states at 1280 and 1030 px, and some at 700 and 560 px, plus `&last`, `&ohne-tray` and `&lang=en`. I clicked through the flows and checked each write in the panel log. Screenshots are in `C:\Users\LuisMendez\.claude\jobs\0b841f5e\tmp\critA\`. The temp scripts are deleted and the worktree is clean. Gaps the README already declares (thin Inbox data, console errors from the fake API, the root check that always says "found") are not scored.

## Design specificity verdict

**More specific than the old page, still in the category.** The core (Allgemein, Dokumente, Anbieter › Vorgaben, Inbox › Nachrichten/Ausführung/Benachrichtigungen) is calm. It shows one section at a time, a breadcrumb h1 ("Inbox / Ausführung") and the scope as a word in the head ("Dieser Ordner · Nordlicht"). Rows are ruled, the control sits on the right, and nothing glows, casts a shadow or carries a side stripe. In this part it reads as Minimap: the scope word in the head is the page's own idea. Outside the core, the old dialogs are visible: Autopilot (labels above, a grid), Workflow › Board (bordered boxes, left checkboxes, labels glued to fields), Workflow › Vorlagen (card list plus editor), Verbindungen (disclosures) and Erweiterungen (left checkboxes). Seen from the outline, about half the sections look like a different product. Overall: a good row grammar that has not yet absorbed the embedded parts.

Measured: 0 primary buttons, 0 box-shadows. No text under 12 px in the draft's own files; one 11.67 px text in an embedded component, see F13. h1 16 px/700, h2 14 px/600, scope word 12 px. Rows are 61 px high, not the intended 44 (F17). Content column 703 px at 1280.

## Nielsen scores

| # | Heuristic | Score | Next point through |
|---|---|---|---|
| 1 | Visibility of system status | 2 | F3, F8, F28 |
| 2 | Match with the real world | 3 | F15, F24 (→ 4) |
| 3 | User control and freedom | 2 | F1, F2, F27 |
| 4 | Consistency and standards | 2 | F4, F9, F28 |
| 5 | Error prevention | 2 | F3, F26, F27 |
| 6 | Recognition rather than recall | 3 | F6, F20 (→ 4) |
| 7 | Flexibility and efficiency | 2 | F6, F7 |
| 8 | Aesthetic and minimalist design | 3 | F14, F10, F17 (→ 4) |
| 9 | Recognize and recover from errors | 2 | F3, F11, F12 |
| 10 | Help and documentation | 2 | F24, F6 (labels and filter carry the help) |
| **Sum** | | **23/40** | old page 18/40 |

## Cognitive load

Checklist: single focus ✓, chunking ✗, grouping ✓, visual hierarchy ✓ (core) / ✗ (Vorlagen), one thing at a time ✓, minimal choices ✗, working memory ✗ (F8: the question does not name the installation and sits away from it), progressive disclosure ✓. **3 failed = moderate.**

Decision points with more than 4 options:
- Outline: 7 groups. The Inbox opens 7 sub-items, so 14 entries are visible (F10).
- Allgemein › Ribbon: 7 rows × 3 controls = 21 controls.
- Inbox › Ausführung: 9 number fields with no grouping (5 fixed, 4 "Ohne Grenze").
- Dokumente › Lesedarstellung: 10 rows; the section has 18 rows and 1374 px height, 29 rows and 2094 px with `&last`.
- Workflow › Status-Zuordnung: 1 + 7 selects in a two-column grid. Each column row has 5 controls (name, colour, ‹, ›, delete).
- Workflow › Vorlagen: 20 templates in the list plus 12 entry checkboxes, each with "nicht angeboten".
- Autopilot: 8 fields.
- Narrow picker: 15 options in one select.

## Emotional journey

1. **Arrival (Ctrl+, from the grid):** good. The page opens with focus in the filter and the outline is visible: calm and fast.
2. **Core sections:** confidence. Rows read the same, and the scope word answers "does this apply everywhere?" before you ask.
3. **Filter:** small disappointment. "Tage", "Schrift", "Tray", "Modell" and "Pfad" find nothing, and Enter does nothing (F6, F7).
4. **Disabling a provider:** short uncertainty. The question appears at the bottom edge of the viewport (y 806–870 of 900), 195 px below the row, without the installation's name. The row already says "Deaktiviert" (F8).
5. **Inbox › Kommunikation/Verbindungen/Diagnose:** doubt. Almost empty, disabled buttons with no reason, one error sentence (F10–F12).
6. **Workflow/Vorlagen:** a break. A dialog poured onto the page, 1569 px long; labels glued to fields (F4, F14).
7. **End (peak-end):** the worst moment comes last. An edit to a built-in template is silently gone after leaving, and so is a column renamed less than 400 ms before leaving (F1, F2). The new promise "everything saves at once" breaks right where trust is built.

## Strengths

1. **One section at a time, with the place in the title.** The breadcrumb h1 ("Anbieter / Vorgaben") and the scope in the head replace 3,200 px of scroll. The outline marks exactly one entry (`aria-current`), and after a change of section the focus goes to the h1.
2. **One row grammar in the core.** `SettingsRow` with the control on the right, a state word in muted next to the checkbox ("Aktiv"/"Deaktiviert", "Kein Tray", "Nicht verfügbar"), and a container query at 520 px. No Save button and no draft any more. A provider change before leaving the section is still written (tested: write after 80 ms).
3. **Restrained toward DESIGN.md.** No primary button anywhere; the only filled button is the red danger button in the inline question. No shadows or stripes. Ctrl+, focuses the filter, Esc clears the filter first and cancels inside the question.

## Findings

| ID | P | H | Tag | Where (file, state) | What is wrong | Fix |
|---|---|---|---|---|---|---|
| F1 | P1 | 3/5 | [DRAFT] | `AbschnittWorkflow.vue` (`onBeforeUnmount(() => clearTimeout(timer))`), `#workflow`; same code in `AbschnittVorlagen.vue` (not measured, file templates only) | Leaving within the 400 ms debounce drops the save. Measured: rename a column and stay → `workflow.save-config`; rename and leave after 150 ms → no write. Anbieter and Autopilot do not have this problem (write after 80 ms). | Flush instead of discard in `onBeforeUnmount`: `if (dirty && valid && !busy) save()`. Better: one shared "save soon, save on leave" helper for all sections. |
| F2 | P1 | 3/1 | [SPEC] (dec. 4 vs. 11) + [DRAFT] | `AbschnittVorlagen.vue`, `#vorlagen` | Editing a built-in template writes nothing. Only a secondary "Als Datei speichern" appears below the editor; leaving discards the edit (name was back after returning). That breaks "save everything at once". The only notice is the tooltip "Eingebaut; liegt noch nicht als Datei vor." | Decide: either the first edit of a built-in template creates the file copy itself and the row shows the word "Eigene Datei", or a built-in template is read-only with a single "Als Datei bearbeiten" at the top of the editor. |
| F3 | P1 | 9/1/5 | [DRAFT] | `AbschnittInbox.vue` `setLimit`, `#inbox-ausfuehrung`; `AbschnittDokumente.vue` `commit`; `#workflow` empty column name | An invalid value is silently not saved and stays visible. Measured: "Turns gleichzeitig" = 99 (max 32) → no write, border unchanged, no `aria-invalid`, the field keeps showing 99. Same for an empty required field and an empty column name. | On invalid blur: red frame plus the range as a word in the row ("1–32"), `aria-invalid`; on leaving, revert the field to the saved value. |
| F4 | P1 | 4 | [SPEC] (dec. 5, 11 embed the dialog parts whole) + [DRAFT] (`einstellungen.css` adapts them only partly) | `#autopilot` (`AutopilotSettings.vue`), `#workflow` (`ConfigSessionSection.vue`, `ConfigWorktreeSection.vue`, `ConfigMappingSection.vue`), `#vorlagen` (`ConfigTemplatesTab.vue`), `#verbindungen`, `#erweiterungen` | Six layout grammars on one page: rows, labels above in a grid, bordered boxes with the checkbox on the left, labels glued to fields with no gap ("Vorgeschlagene Zielspalte▢", "Ort der Worktrees▢", "Name▢", "Beschreibung▢", "Prompt" at the bottom left of a 186 px textarea), disclosures, a list with checkboxes on the left. | Put every single setting into `SettingsRow` (Autopilot fields, Session-Start, Worktrees, mapping as rows "ungeklärt → [Eingang]"). The Vorlagen editor gets labels above full-width fields. Checkboxes on the right everywhere. |
| F5 | P1 | 4/8 | [DRAFT] | `AbschnittAutopilot.vue` + `.settings-autopilot`, `#autopilot` at 1030 and 700 px | The Autopilot grid ignores the column. At 1280 the fields run to x=1046 while the head ends at 967. At 1030 the selects are cut off at the window edge (right 1039 > 1030, scrollWidth 743 > 734). At 700: right 742 > 700. | Give `.settings-autopilot` `max-width: 100%`, `min-width: 0` on the grid children and a container query to one column. Better: rows (F4). |
| F6 | P2 | 6/7 | [DRAFT] | `eintraege.ts`, `Gliederung.vue` | The filter knows 21 entries, but the page has about 100 controls. No hits for visible labels: Tage, Schrift, Theme, Tray, Turns, Modell, Hintergrund, Prompt, Worktree, Regeln, MCP, Migration. "Basisordner" finds the row whose label is "Pfad im Ordner"; "Pfad" finds nothing. | Build the index from the rendered `data-setting` rows with their own label, plus h2 headings and option words. Never use a second name. |
| F7 | P2 | 7 | [DRAFT] | `Gliederung.vue`, `#filter` | No keyboard path from the filter to a hit: Enter does nothing, ArrowDown stays in the field. After a pick the query stays and the outline stays in hit mode, so the current place is not marked. With the sidebar collapsed or at 700 px there is no filter at all (only the picker). | Combobox pattern: arrows through the hits, Enter opens the first one. Clear the query after a pick. In the picker state, put the filter field above the picker as well. |
| F8 | P2 | 1/5/6 | [DRAFT] | `AbschnittAnbieter.vue` `.settings-confirm`, `#abschalten` | The question sits after the whole Installationen group: 195 px below the toggled "Claude Code" row, at the bottom edge of the viewport (y 806–870/900). It does not name the installation ("Laufende Sessions bleiben geöffnet. Nur neue Starts sperren?"). The row already says "Deaktiviert" before anything is confirmed. Keyboard: 3 more Tabs past other checkboxes before "Abbrechen". | Put the question directly under its row and name the installation ("Claude Code abschalten? [Abbrechen] [Nur neue Starts sperren]"). Until confirmed, keep "Aktiv" or show "Wartet". Move focus to "Abbrechen". |
| F9 | P2 | 4/1 | [SPEC] dec. 2 + [DRAFT] | `Seite.vue` head, `AbschnittDokumente.vue` h2, `SettingsRow.vue`, `#anbieter` "Regeln für diesen Ordner", `#erweiterungen` "Für alle Ordner / Aus diesem Ordner", `#inbox-dateien` | The scope appears in five forms: under the row label, in the h1 head, at the end of an h2, as heading text, and as Erweiterungen group headings. In mixed sections the global rows carry no word ("MiB je Ordner" in Dokumente reads like a folder setting). Inbox › Dateien says "Dieser Ordner" in the head but contains "Austausch und globale Vorlagen" (the open point of the plan). | One form: the scope word in the heading slot (h1 or h2, on the right), always the same word. "Regeln für diesen Ordner" → "Regeln" + "Dieser Ordner". Decide the open point: global templates move to Allgemein. |
| F10 | P2 | 8/6 | [SPEC] dec. 1, 6 | Outline, `#inbox-verbindungen`, `#inbox-diagnose`, `#inbox-kommunikation`, `#inbox-dateien` | The Inbox has 7 sub-items. Three are almost empty: Verbindungen = 2 buttons, one disabled; Diagnose = 1 disabled button; Kommunikation = button, error sentence, empty "Zugriffe". Dateien holds only actions (Projekt einrichten…, Migration prüfen…, an export tool), not settings. | Fold into 4: Nachrichten (with Benachrichtigungen), Ausführung, Kommunikation, Verbindungen und Diagnose. Move migration, export and project setup to the Inbox, where the state lives. |
| F11 | P2 | 9 | [DRAFT] (wrapper shows them) | `#inbox-verbindungen` "Konfiguration kopieren", `#inbox-diagnose` "Dateien prüfen", `#inbox-kommunikation` "Aktualisieren", `#inbox-dateien` "Vorschau", `#verbindungen` "Zurücksetzen" | Disabled buttons with no state word give no reason. | Put a state word next to them ("Nicht verbunden", "Keine Dateien") or hide the button. |
| F12 | P2 | 9/8 | [DRAFT] | `InboxCommunicationSettings.vue`, `#inbox-kommunikation` | A hint sentence as an error: "Rollen konnten nicht bestätigt werden. Bitte neu laden." (EN: "…Reload to review the current profile."). The button is called "Aktualisieren" and sits 40 px higher in the heading. | Red state word "Nicht geladen" plus a "Neu laden" button right next to it, with the same verb. |
| F13 | P2 | rule | [DRAFT] (draft CSS does not override) | `ConfigRootState.vue` `small.root-state`, `#workflow` | "Ordner gefunden." at 11.67 px breaks the 12 px floor, and it is a sentence with a full stop. | `font-size: var(--text-s)`; the word "Gefunden" / "Nicht gefunden". |
| F14 | P2 | 8 | [DRAFT] | `einstellungen.css` `.settings-draft[data-section='workflow-templates'] { max-width: 860px }`, `#vorlagen` | The README claims "takes the 860 px of the dialog". The rule sits on the scroller, and the inner box stays at 640 + 2×page, so the content is 695 px (narrower than other sections). List 230 px, editor 362 px, Name field 165 px, 11 × "nicht angeboten", page 1569 px. | Put the width on `.settings-draft-inner`, or stack the list over the editor. For entries, show only the offered ones plus "Einstieg hinzufügen"; drop "nicht angeboten" (an empty checkbox already says it). |
| F15 | P2 | 2/4 | [DRAFT] | `#vorlagen`, `#anbieter`, `#autopilot` | Words collide: section "Vorgaben" (defaults); badge "Vorgabe" = built-in; badge "Standard" = default template; options "Globale Vorgabe" (Anbieter) and "Standard (wie App-Einstellung)" (Vorlagen) both mean "inherit"; "Standard" is also a model and an effort level. | Badge "Eingebaut"; one inherit phrase everywhere ("Wie alle Ordner"); keep "Standard" only for a default template. |
| F16 | P2 | rule (no explaining tooltips) | [DRAFT] | `#workflow` `title="Geschlossen bleibt: Hier stehen die geschlossenen Tickets."`, `title=inbox/clarify…` (repeats the visible id); `#vorlagen` `title="Eingebaut; liegt noch nicht als Datei vor."`, `title="Standard für …"` | Explanatory tooltips, which the user's rule forbids. | Remove them. The lock icon plus "Abschlussspalte" is enough; Eingebaut/Standard as the badge word (F15). |
| F17 | P2 | 8 | [DRAFT] | `einstellungen.css` `.settings-row` (`box-sizing: content-box`) | `min-height: 44px` + `padding: 8px 0` + border gives 61 px rows, also for single checkboxes. Dokumente: 18 rows = 1374 px; with `&last` 2094 px. In the core only 10 rows fit in the first viewport. | `box-sizing: border-box` (44 px), or `min-height: 28px` plus padding. That is about 25 % less height. |
| F18 | P3 | 8/7 | [DRAFT] | `AbschnittDokumente.vue`, `#dokumente&last` | 14 image grants × 61 px = 854 px, sorted lexically (1, 10, 11, …, 2). The decision ("Erlaubt"/"Blockiert") cannot be changed, only removed. No bulk action. | Natural sort, 44 px rows (F17), decision as a select (Erlaubt/Blockiert/Entfernen). |
| F19 | P3 | 4 | [DRAFT] | `einstellungen.css` `@container settings (max-width: 520px)`, `#anbieter` at 560 px | Stacked: a lone checkbox stays to the right of its label, but "Aktiv ☑" (state word + checkbox) drops under the label. Two forms in the same section. | Extend the `:has()` rule to `.state + input[type=checkbox]`. |
| F20 | P3 | 6 | [DRAFT] | `Seite.vue` `.settings-draft-pick`, `#eingeklappt` | The picker shows only the sub-item ("Ausführung", "Vorgaben", "Board") and has no visible label. 15 options, two "Verbindungen…" in different groups. The h1 below repeats it (34 px picker + h1). | Option text "Inbox › Ausführung"; when the picker is visible, drop the h1 or merge it into the picker. |
| F21 | P3 | 4 | [DRAFT]/[SPEC] | `#allgemein` Ribbon (up/down chevrons) vs. `#workflow` columns (‹ ›, "nach links/rechts") | Two move metaphors in two vertical lists. | Up/down in both lists, or show the columns horizontally. |
| F22 | P3 | 1 | [DRAFT] | `AbschnittAllgemein.vue` Ribbon | The visibility checkbox has no word; hidden areas get greyed-out arrows with no reason. | State word "Ausgeblendet" when unticked. |
| F23 | P3 | 4 | [DRAFT] (embedded unchanged) | `SettingsExtensions.vue`, `#erweiterungen` | The state column is ragged ("an" at x≈840 when there is an "Einstellungen" link, ≈948 without one). Checkboxes on the left, unlike everywhere else. | `SettingsRow`: name left, state word and checkbox right, link as a quiet button before them. |
| F24 | P3 | 2/10 | [DRAFT] | `#inbox-nachrichten` "Rückkehrübersicht", "Inaktive Informationsverläufe bei Rückkehr archivieren"; `#inbox-ausfuehrung` "Turns", "Ketten"; `#autopilot` "Aufwand (Effort)", "Abholen"; `#inbox-dateien` "Migration von V1 auf V2"; `#vorlagen` "Einstiege"; `#anbieter` "Ctrl+F6" in the German UI | Without hint sentences the labels have to carry everything. Several are jargon or mixed-language. | "Übersicht nach Rückkehr zeigen", "Alte Verläufe archivieren", "Aufwand", "Strg+F6"; "Einstiege" → "Angeboten bei". |
| F25 | P2 | brand | [SPEC] | `#inbox-benachrichtigungen` (`InboxAlerts.vue`) | Desktop notifications contradict "no notifications" in PRODUCT.md (old F24, still open). | Name the exception in PRODUCT/DESIGN or remove it. |
| F26 | P2 | 5/4 | [DRAFT] | `AbschnittWorkflow.vue` `.root-input`, `#workflow` | The path saves on every 400 ms pause in typing. Measured: `root: "gibtsnicht"` was written. Intermediate states like ".scr" get written too. Numbers commit on blur, text on a pause: two rules for the same kind of field. | Text and path fields commit on blur/Enter like the numbers. Write only when the folder check passes. |
| F27 | P2 | 3/5 | [DRAFT] | `AbschnittDokumente.vue` h2 "Lesedarstellung zurücksetzen", `#dokumente` | One click resets 10 settings at once, with no question and no undo. Meanwhile a single provider toggle does ask. | After the reset, "Zurückgesetzt · Rückgängig" in the heading for a few seconds, or the same inline question. |
| F28 | P2 | 1/4 | [DRAFT] | all sections | Six save timings (immediate, on blur, 250 ms, 400 ms, 600 ms, button) and no trace that anything was saved. Combined with F1–F3 the user cannot tell whether a change took effect. | One timing (immediately, or on blur for text). On failure a red word in the row. No permanent "Gespeichert", but an error must never pass silently. |
| F29 | P3 | 1 | outside the draft (app frame) | Ribbon, every state | Old F13 still open: the Ribbon marks "Dateien" and "Einstellungen" as current at the same time. | Mark only Einstellungen. Show the remembered area with an outline. |

## Persona red flags

- **Alex (power user):**
  - The filter does not respond to Enter or the arrow keys, and "Tage", "Modell" and "Tray" find nothing (F6, F7).
  - A column renamed right before Ctrl+Tab away is lost (F1).
  - 61 px rows mean scrolling even in short sections (F17).
- **Sam (keyboard/screen reader):**
  - The disable question is 3 Tabs away from its row and does not name the installation (F8).
  - An invalid number gets no `aria-invalid` and no word (F3).
  - Explanatory `title` tooltips (F16).
  - The narrow picker has no visible label (F20).
  - Positive: focus on the h1 after a section change; every outline entry is its own Tab stop.
- **Riley (stress tester):**
  - 99 in "Turns gleichzeitig" stays visible but is not saved (F3).
  - A built-in template edit disappears (F2).
  - The Autopilot fields are cut off at 1030 px (F5).
  - A partial path gets saved (F26).
  - 14 grants sorted 1, 10, 11 (F18).
- **Developer with many sessions (from PRODUCT.md):**
  - Wants to change the Inbox concurrency limit or the default provider mid-session. The core path works.
  - But Inbox › Kommunikation/Verbindungen/Diagnose show almost empty pages with disabled buttons (F10, F11). Trust drops exactly where agents are connected.
- **Team developer with a fresh folder:**
  - The folder setup is now gathered in one place (Inbox, Autopilot, Workflow). That is good.
  - But the scope appears in five forms (F9), and Inbox › Dateien mixes "Dieser Ordner" with "global" templates.

## Provocative questions

- If "everything saves at once" is the promise: why does a built-in template need a Save button at all? Could a built-in template simply not be editable?
- The Workflow and Vorlagen sections are the old dialog on a page. Would a dedicated full-width editor (Vorlagen as its own view, like the Board) be more honest than squeezing it into 703 px?
- Do Inbox › Verbindungen and Diagnose earn their own outline entry with 1–2 buttons each? Or is that the "IDE clutter" DESIGN.md forbids?
- Scope is the first question about every setting, yet it appears in five forms. Which single one does a user learn after a week?
- The filter is the fastest way into 100 settings but knows only 21. Is a filter that misses visible words worse than none?

## Old critique (2026-12-18): status

| Old | Status | Evidence |
|---|---|---|
| F1 three save models | **partly fixed** | No Save/Apply in the core; but six timings, a button for built-in templates (F2, F28) |
| F2 draft lost silently | **partly fixed** | Anbieter/Autopilot write even on a quick leave; Workflow/Vorlagen drop it (F1), built-in templates too (F2) |
| F3 long scroll, no navigation | **fixed** | One section at a time, picker when the sidebar is collapsed or the window narrow |
| F4 settings in four places | **fixed** | Inbox, Autopilot, Workflow as sections |
| F5 scope invisible | **partly fixed** | Scope word present, but in five forms (F9); Inbox › Dateien contradicts |
| F6 hint sentences | **mostly fixed** | Hidden with CSS; left: error sentence (F12), "Ordner gefunden." (F13), tooltips (F16) |
| F7 preferences mixed with diagnosis | **fixed** | Vorgaben / Verbindungen und Diagnose |
| F8 four row forms | **partly fixed** | Core uniform; Autopilot, Workflow, Vorlagen and Erweiterungen still have their own (F4) |
| F9 fixed 29 px h1 | **fixed** | 16 px breadcrumb h1 |
| F10 uneven spacing | **mostly fixed** | Core consistent; Workflow/Vorlagen not |
| F11 "Bereiche in der Leiste" | **fixed** | "Ribbon" with order and visibility |
| F12 Erweiterungen rows say it three times | **open** | Embedded unchanged, ragged state column (F23) |
| F13 two Ribbon entries highlighted | **open** | Dateien + Einstellungen (F29) |
| F14 outline one Tab stop | **fixed** | Each entry its own button |
| F15 uneven wrapping | **partly fixed** | Container query; state + checkbox differs (F19), Autopilot overflows (F5) |
| F16 Pausieren/Notstopp in settings | **fixed** | Gone (the Inbox head is not shown here) |
| F17 duplicate Inbox content | **fixed** | Zugriffe only under Kommunikation |
| F18 amber for "Unbekannt" | **fixed (CSS)** | Muted in Diagnose |
| F19 "Umgebung" instead of "Ordner" | **partly fixed** | Background row says "Ordner"; the head uses "Dieser Ordner" |
| F20 width sliders | **fixed** | Removed |
| F21 "MCP-Programm fehlt" with no remedy | **open** | Inbox › Verbindungen: disabled "Konfiguration kopieren" with no reason (F11) |
| F22 heading hierarchy | **mostly fixed** | Two levels in the core |
| F23 label wraps | **fixed** | "Diagnose" |
| F24 desktop notifications | **open** | F25 |
| F25 "Knopf Schließen" | **fixed** | "Fenster schließen"; new jargon F24 |
| F26 unclear "Zurücksetzen" | **fixed** | "Lesedarstellung zurücksetzen" in the heading (no undo, F27) |
| F27 no search | **partly fixed** | Ctrl+, and filter exist; incomplete, no keyboard pick (F6, F7) |
| F28 same buttons, different targets | **fixed** | Links replaced by sections |
