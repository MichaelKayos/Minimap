# Bestandsaufnahme: UI-Muster der Oberfläche

**Entwurf, automatisch erhoben.** Commit `73768dd24` (Branch `feature/app-rahmen-als-huelle`), erhoben am 24.12.2026. Nur gelesen: kein Build, kein Test, keine Änderung im Repo. Während der Erhebung kamen zwei Commits einer anderen Sitzung dazu (`43f3559a0`, `cbafac21d`); sie ändern nichts unter `src/` (`git diff --stat 73768dd24 cbafac21d -- src` ist leer), die Zahlen gelten für beide Stände.

**Nachtrag vom 24.12.2026**, nach dem Lesen des Berichts:

- Die beiden Commits während der Erhebung stammen aus derselben Sitzung, nicht aus einer anderen.
- „584 Klassensätze“ an Knöpfen und „107“ an Dialogen zählen Zeichenketten, nicht Aussehen. Nachgezählt mit `@vue/compiler-sfc` über dieselben Dateien: Die gemeinsamen Knopfklassen stehen in 19 Kombinationen (`button quiet` 578, `button` 575, keine 329, `button small` 197, `button primary` 190, `button quiet small` 136, `icon-button` 87); 749 Knöpfe tragen daneben eine eigene Klasse, 491 Namen, 401 davon einmal (`close` 59, `row` 33, `cancel` 14, `confirm` 12). Die Rahmenklassen der Dialoge stehen in 4 Kombinationen (Abschnitt 2c); die fünf Formen der Knopfleiste sind zwei Klassennamen, die `dialogs.css` beide gestaltet, an `div` oder `footer`.
- „Am Baustein vorbei“ mischt zwei Fälle: Es gibt einen Baustein und er wird umgangen (Laden, Schalter, Menü), oder es gibt keinen (Hinweis in der Ansicht, Fehler mit Ausweg, Leer). Der Plan trennt sie.

Kennzeichen an jeder Aussage:

- **[gezählt]**: Zählung per Skript; das Muster steht dabei.
- **[gelesen]**: Datei geöffnet und geprüft.
- **[Einschätzung]**: Deutung einer Zahl, nicht selbst gezählt.

Grundlage der Zählung: Alle 1492 `.vue`-Dateien unter `src/renderer/src/` (1491 unter `components/`, dazu `App.vue`) wurden mit `@vue/compiler-sfc` gelesen (0 Fehler). Aus den Vorlagen entstand je Element eine Zeile (16 921 Elemente): Tag, statische Klassen, `:class`, Attribute (statisch und gebunden), Ereignisse, Vorfahren, Text der direkten Kinder. Dazu die 1243 `<style>`-Blöcke. Zeilennummern gelten für die Datei. Pfade unten ohne `src/renderer/src/components/`.

## Überblick

| Muster | gemeinsamer Baustein heute | Vorkommen | davon am Baustein vorbei | Varianten |
| --- | --- | --- | --- | --- |
| 1 Knöpfe | CSS-Klassen aus `styles/buttons.css`; keine Komponente | 2234 `<button>` in 922 Dateien | 283 ohne gemeinsame Klasse außerhalb von `ui/` (12,7 %, 179 Dateien); 273 Dateien geben Knöpfen im `<style scoped>` ein eigenes Aussehen | 584 Klassensätze, 504 Klassennamen |
| 2 Dialoge | `ui/ModalDialog.vue` (Verhalten), Klassen aus `dialogs.css` (Aussehen) | 108 direkte Nutzer, 26 weitere über 5 Dialog-Schalen | 0 rohe `<dialog>`; 3 `role="dialog"` auf `<div>`; 10 Flächen mit `popover`, 9 davon ohne Anmeldung im Stapel in ihrer Datei | 107 Klassensätze an 108 `ModalDialog`; 5 Formen der Knopfleiste |
| 3 Hinweise | Store `notices.ts` mit 3 Anzeige-Komponenten; Klasse `.notice-banner` | 716 Elemente mit `role="alert"` oder `role="status"` in 493 Dateien; darunter 288 Fehler-, 32 Lade- und 26 Leertexte, die auch in Zeile 4 und 5 zählen | 702 stehen direkt in der Ansicht (716 ohne 4 in den Anzeige-Komponenten, 8 `.notice-banner`, 2 in `ui/`); für den Hinweis in der Ansicht gibt es keinen Baustein | 52 Klassensätze an `alert`, 114 an `status`; 357 ohne Klasse |
| 4 Fehler | `ui/ErrorDetails.vue` (nur die ausklappbaren Details) | 330 Elemente mit Fehlertext in 289 Dateien (Heuristik über den Namen im Ausdruck) | `ErrorDetails` in 7 Dateien; kein Baustein für Satz, Rolle und „Erneut versuchen“ | 32 Fehlerklassen; Rolle 193 `alert`, 60 `status`, 76 keine |
| 5 Laden, Leer | `ui/LoadingNotice.vue`, `.spinner`; für Leer keiner | Laden: 39 `LoadingNotice`, 77 Elemente mit Ladetext daneben (Heuristik), 19 `.spinner` direkt. Leer: 197 Elemente in 172 Dateien (Heuristik) | Laden: 77 Texte und 19 Kreise. Leer: alle 197 | Leer: 31 Klassennamen, 94 ohne Klasse; Rolle 172 keine, 22 `status` |
| 6 Felder | Elementregeln in `fields.css`, `.form-dialog .field` in `forms.css`; keine Komponente | 670 Textfelder in 358 Dateien | 87 Dateien mit eigenem Feld-Aussehen im `<style scoped>` | 108 Felder mit eigener Klasse (94 Namen); 6 Wege der Beschriftung |
| 7 Schalter, Häkchen | `ui/SwitchButton.vue`; Häkchen aus `fields.css`, `.check-toggle` | 2 `SwitchButton`; 155 Häkchen in 125 Dateien; 145 Elemente mit `aria-pressed` (144 Knöpfe) | `.check-toggle` an 9 von 155 Häkchen | 42 Formen des Elternteils eines Häkchens |
| 8 Menüs | `ui/ContextMenu.vue`, `usePopupMenu`, `.popup-menu`, `.menu-item` | 15 `ContextMenu`; 10 `role="menu"` außerhalb von `ui/`; 13 Komponenten `*Menu` | 8 von 10 `role="menu"` ohne `.popup-menu`; 8 von 18 `menuitem` ohne `.menu-item` | 7 Klassensätze an 10 Menüs |
| 9 Reiter, Tooltips, Abzeichen | `.segmented`; Attribut `title`; `StatusParts`, `SandboxChip`, `.quiet-badge`, `sessions/status.css` | 5 `tablist`; 449 `title` in 261 Dateien; 300 Elemente mit Status-Klassen in 190 Dateien | 5 Reiterleisten mit je eigener Klasse; 3 eigene Tooltips; `.config-tabs` hat 0 Nutzer | 61 Status-Klassennamen, 15 für Chip und Abzeichen |

Alle Zahlen der Tabelle: [gezählt], Muster und Grenzen im jeweiligen Abschnitt.

## Größe des gemeinsamen CSS und der eigenen Stile

- `styles/` hat 10 Module mit 1954 Zeilen: `base.css` 47, `buttons.css` 301, `components.css` 537, `dialogs.css` 187, `fields.css` 242, `forms.css` 99, `layout.css` 52, `pages.css` 79, `tokens.css` 271, `utilities.css` 139. Dazu `styles.css` (16, sammelt die Module) und `sessions/status.css` (118, Statusfarben). [gezählt: `wc -l`]
- 52 `.css`-Dateien liegen neben Komponenten unter `components/` mit zusammen 4784 Zeilen (dritte Ebene nach `docs/architecture.md`, Punkt „Aussehen (CSS)“). 16 davon enthalten Regeln mit Subjekt `button`, `.button` oder `.icon-button` (40 Regeln). [gezählt]
- 1238 `<style scoped>`-Blöcke in 1222 Dateien mit 43 943 Zeilen und 7145 Regeln; 5 Blöcke ohne `scoped` (142 Zeilen). [gezählt: Regeln per Regex `Selektor { … }`, At-Regeln nicht mitgezählt, keine Verschachtelung mit `&` gefunden]
- Verhältnis: 1954 Zeilen gemeinsames CSS stehen 43 943 Zeilen in `scoped`-Blöcken und 4784 Zeilen in Nachbar-Dateien gegenüber. [gezählt] Wie viel davon Aufbau einer Ansicht ist und wie viel Aussehen von Bausteinen, zeigt die Zeilenzahl nicht. [Einschätzung]

### `<style scoped>`-Blöcke mit eigenem Aussehen für Knopf, Feld oder Hinweis

Gezählt ist ein Block, wenn eine Regel darin eine dieser Eigenschaften setzt: `color`, `background`, `border*`, `padding*`, `height`, `min-height`, `font-size`, `font-weight`, und ihr Subjekt (letzter Teil des Selektors) dies ist:

| Gruppe | Subjekt der Regel | Blöcke |
| --- | --- | --- |
| Knopf | Element `button`, eine gemeinsame Knopfklasse, oder eine Klasse, die in derselben Datei an einem `<button>` steht | 273 |
| Feld | Element `input`, `select`, `textarea`, oder eine Klasse, die in derselben Datei an einem Feld steht | 87 |
| Hinweis, Fehler, Leer | `.notice`, `.hint`, `.error`, `.failure`, `.failed`, `.problem`, `.warning`, `.banner`, `.note`, `.empty`, oder ein Selektor mit `[role='alert']` oder `[role='status']` | 150 |
| mindestens eine der drei | | 439 von 1238 |

[gezählt] Enger gefasst (Regel setzt Fläche, Rahmen oder Radius): Knopf 160 Dateien, Feld 66. [gezählt] `.btn` kommt in keinem Block vor (0). [gezählt]

Im Einzelnen für Knöpfe: 109 Regeln in 64 Dateien auf dem Element `button`; 82 Regeln in 61 Dateien überschreiben eine gemeinsame Knopfklasse im Kontext; 394 Regeln in 184 Dateien auf einer eigenen Klasse eines Knopfs. [gezählt]

Fünf Beispiele [gelesen]:

- `diagrams/DiagramStorySteps.vue:37` `.steps button { padding: 6px 10px; border: 0; border-radius: var(--radius-m); background: none; color: var(--muted); … }`: eigener Knopf ohne Klasse.
- `frame/RightSidebarEmpty.vue:158` `.empty-actions .icon-button { width: 36px; height: 36px; border-color: var(--line); border-radius: var(--radius-m); background: var(--surface); }`: gemeinsame Klasse, andere Größe und Fläche.
- `agent-inbox/InboxConversation.vue:208` `.actions .button { min-height: 29px; padding: 4px 8px; font-size: var(--text-s); }`: eine Größe neben `.button` (34 px) und `.button.small` (26 px).
- `agent-inbox/InboxArtifact.vue:92` `input { padding: 9px; color: var(--text); background: var(--inset); border: 1px solid var(--field-line); border-radius: var(--radius-m); }`: wiederholt Werte aus `fields.css` mit anderem Abstand.
- `git-bar/GitBranchMenu.vue:270` `.menu-item { min-height: 28px; padding: 4px 8px; background: none; border: 0; border-radius: var(--radius-s); font-size: var(--text-s); … }`: derselbe Klassenname wie in `buttons.css:229` (dort `min-height: 32px`), im Block neu gesetzt.
- Dazu `agent-inbox/InboxJobDialog.vue:211` `[role='alert'] { color: var(--red); }`: die Fehlerfarbe hängt an der Rolle, nicht an einer Klasse (33 Dateien mit solchen Regeln).

Streuung der Werte in den Knopfregeln der `scoped`-Blöcke [gezählt]: `padding` 232 Angaben mit 84 verschiedenen Werten; `min-height` 86 Angaben, 15 Werte (28 px 31-mal, 30 px 12, 24 px 10, 26 px 6, 29 px 6, 34 px 4); `height` 69 Angaben, 16 Werte; `border-radius` 100 Angaben, 10 Werte (`--radius-s` 45, `--radius-m` 36); `font-weight` 24 Angaben, 6 Werte (600 19-mal, je einmal 400, 500, 550, 620, 650). Die häufigsten Farbwerte sind Variablen aus `tokens.css` (`color`: `--text` 107, `--muted` 62, `--accent` 44; `background`: `--hover` 74, `none` 73, `--selected` 45). [gezählt]

## 1 Knöpfe

**(a) Aufbau.** Es gibt keine Knopf-Komponente. Das Aussehen kommt aus `styles/buttons.css`: `.button` mit `.primary`, `.danger`, `.quiet`, `.small`, `.square`; `.icon-button`; `.text-button`; `.chip-button`; `.back-link`; `.menu-item`; `.split-button`; `.segmented > button`. Dazu `.count-filter` und `.new-card .new-session` in `components.css`. [gelesen] 25 Dateien heißen `*Button.vue`; sie sind fachliche Knöpfe (etwa `sessions/StopButton.vue`), keine Basis. [gezählt: Dateiname] [Einschätzung]

**(b) Zahlen.** 2234 `<button>` in 922 Dateien (5 davon in `ui/`); `grep '<button'` gibt dieselbe Zahl. Am häufigsten in `sessions/` (370), `workflow/` (263), `interactions/` (189), `agent-inbox/` (164). Dazu 4 `<a>` mit `.button`. [gezählt]

**(c) Varianten.** Einordnung jedes `<button>` [gezählt: statische Klassen und Elternteil in derselben Datei]:

| Einordnung | Anzahl |
| --- | --- |
| trägt eine gemeinsame Klasse (`button`, `icon-button`, `text-button`, `chip-button`, `menu-item`, `back-link`, `count-filter`) | 1905 |
| gemeinsame Klasse nur in `:class` | 5 |
| Kind von `.segmented` | 37 |
| `.new-card .new-session` | 1 |
| nur eigene Klasse | 195 (142 Dateien) |
| nur `:class` | 4 |
| keine Klasse | 87 (44 Dateien) |

Die 15 häufigsten Klassensätze (von 584 verschiedenen) [gezählt]: `button` 418, `button quiet` 392, `button small` 170, `button primary` 150, keine statische Klasse 131, `button quiet small` 94, `button close quiet` 49, `icon-button` 47, `row` 27, `text-button` 15, `button quiet square` 14, `button cancel quiet` 13, `button primary small` 13, `button danger` 12, `icon-button square` 9.

Einzelne Klassen an `<button>`: `button` 1751, `quiet` 754, `small` 351, `primary` 205, `icon-button` 101, `close` 59, `square` 46, `text-button` 34, `danger` 21, `menu-item` 11, `back-link` 7, `chip-button` 5. [gezählt]

**(d) Am Vokabular vorbei.**

- 286 Knöpfe ohne gemeinsame Klasse (195 + 87 + 4). Drei davon sind Bausteine in `ui/` (`ui/SwitchButton.vue:31`, `ui/ContextMenu.vue:95`, `ui/DiffTable.vue:48`); außerhalb von `ui/` bleiben 283 in 179 Dateien (194 nur eigene Klasse in 141 Dateien, 86 ohne Klasse in 43, 3 nur `:class`), das sind 12,7 % der 2229 Knöpfe dort. Von den 292 Knöpfen ohne statische gemeinsame Klasse außerhalb von `.segmented` (188 Dateien) haben 199 in 138 Dateien eine Aussehens-Regel im `scoped`-Block derselben Datei. [gezählt] Die übrigen 93 bekommen ihr Aussehen aus einer Nachbar-`.css`, vom Elternteil oder bleiben beim Grundstil des Browsers; nicht einzeln geprüft. [Einschätzung]
- 485 `.button` tragen eine weitere Klasse außerhalb des Vokabulars (293 Dateien); bei 77 davon (64 Dateien) setzt der `scoped`-Block für diese Klasse eine Aussehens-Regel, bei den übrigen 408 keine der genannten Eigenschaften. [gezählt]
- 45 von 101 `.icon-button` tragen eine weitere eigene Klasse. [gezählt]
- 137 `<button>` stehen an der Wurzel einer Komponente; an sie kann der Aufrufer Klassen weitergeben, die die Zählung nicht sieht. [gezählt]

**Primärer Knopf** (DESIGN.md, „The One Light Rule“: höchstens einer je Ansicht). 233 Knöpfe mit `primary` (205 statisch, 28 in `:class`) in 207 Dateien, dazu 1 `<a>`. 23 Dateien enthalten mehr als einen; in 10 davon steht höchstens einer ohne `v-if`/`v-else` am Knopf. [gezählt] Beispiele [gelesen]: `browser/GuestProblem.vue:25,28,31` (drei, in einer `v-if`/`v-else-if`/`v-else`-Kette, also je Zustand einer); `sessions/StartFailure.vue:32,37,40` (zwei Zweige, im zweiten `:class="{ primary: !confirms }"`). Ob eine *Ansicht* mehr als einen zeigt, sagt die Zahl nicht: Eine Ansicht besteht aus vielen Dateien. Die Regel prüft heute kein Baustein. [Einschätzung]

**(e) Zugänglichkeit.**

- Knöpfe nur mit Symbol (Inhalt nur `AppIcon`, `svg` oder `img`): 218 in 168 Dateien. 217 haben `aria-label`, 1 ist `aria-hidden`. 116 tragen zusätzlich `title`, 102 nicht. Beispiele ohne `title`: `agent-inbox/InboxAgentDetail.vue:36`, `browser/BrowserDialogHeading.vue:20`, `costs/CostMachineDialog.vue:49`; mit `title`: `agent-inbox/InboxThreadDetails.vue:30`, `dialogs/AutopilotDialog.vue:96`, `frame/MaximizeButton.vue:23`. [gezählt]
- Dieselben 218 Symbolknöpfe verteilen sich auf vier Bauweisen mit 90 Klassensätzen: `.icon-button` 80, `.button` ohne `.square` 76, `.button.square` 30, eigene Klasse 32 (etwa `agent-inbox/InboxComposer.vue:123`, `frame/SidebarFeatureList.vue:126`, `preview/OutlineList.vue:35`). [gezählt]
- Weiter gefasst (kein Text und kein Ausdruck im Inhalt, auch wenn eine Komponente darin Text zeichnet): 269 Knöpfe; 261 mit `aria-label`, 3 nur mit `title` (`agent-access/AccessStatus.vue:73`, `sessions/ArchiveList.vue:30`, `start/FolderSwitcher.vue:169`; alle drei haben eine Komponente mit Text als Kind), 5 ohne Namen im Markup. Von den 5 sind 2 bewusst aus dem Baum genommen (`frame/EnvironmentView.vue:129`, `project-map/MapList.vue:99`: `aria-hidden` und `tabindex="-1"`), 3 enthalten eine Komponente mit Text. [gezählt] [gelesen]
- `type`: 1829 `type="button"`, 105 `submit`, 300 ohne `type` (15 davon in einem `<form>` derselben Datei). Beispiele ohne: `agent-inbox/InboxAgentDetail.vue:36`, `git-review/GitCenterActions.vue:48`, `harness-details/HarnessActivity.vue:43`. [gezählt]
- Gesperrt: 909 Knöpfe mit `disabled`, 22 mit `aria-disabled`, keiner mit beidem. `buttons.css:24` beschreibt `aria-disabled` als den Weg, auf dem der Knopf erreichbar bleibt und im Titel den Grund sagt; 94 Knöpfe verbinden `disabled` mit `title`. Beispiele `aria-disabled`: `agent-inbox/InboxArtifactPreview.vue:21`, `costs/CostOverviewPage.vue:55`, `diagrams/DiagramStoryBar.vue:18`; `disabled` mit `title`: `canvas/CanvasToolbar.vue:42`, `dialogs/NewSessionActions.vue:54`, `frame/OperationStack.vue:69`. [gezählt] [gelesen: CSS-Kommentar]
- Zustände: `aria-pressed` 144, `aria-expanded` 81, `aria-haspopup` 52, `aria-busy` 8. [gezählt]
- Klickbare Elemente, die kein Knopf sind (HTML-Tag mit `@click`, ohne `a`, `input`, `label`, `summary`): 33; 14 davon ohne `role` und ohne `tabindex`, etwa `browser/MarkingLayer.vue:100`, `costs/CostRowItem.vue:28`, `frame/SidebarPlaceList.vue:108`. `role="button"` an anderen Tags: 2. [gezählt] Ob daneben ein Knopf dieselbe Aktion bietet, ist nicht geprüft. [Einschätzung]

## 2 Dialoge und Overlays

**(a) Aufbau.** `ui/ModalDialog.vue` (82 Zeilen) ist die Basis: natives `<dialog>`, `showModal`, Anmeldung im Stapel über `useOverlay`, `close` bei Esc, Props `busy`, `once`, `required`, `returnFocus`, `docked`, `kind`. Es zeichnet nichts: Rahmen, Kopf, Knopfleiste und Klassen bringt jeder Nutzer mit; das Aussehen kommt aus `.modal-dialog`, `.question-dialog` (`dialogs.css`) und `.form-dialog` (`forms.css`). [gelesen] Welcher Dialog offen ist, hält `stores/dialogs.ts` (höchstens einer; Rückfragen über `confirm`). [gelesen]

**(b) Zahlen.**

- `<ModalDialog>` steht in 108 Dateien je einmal (109 Dateien importieren es). [gezählt]
- 5 dieser Dateien sind Schalen mit `<slot>`: `workflow/WorkflowDialog.vue` (19 Nutzer), `dialogs/WorktreeQuestionDialog.vue` (2), `search/SearchDialog.vue` (2), `whiteboard/WhiteboardDialog.vue` (2), `agent-inbox/InboxDeliveryDialog.vue` (1): 26 weitere Dialoge. [gezählt]
- Rohes `<dialog>` außerhalb von `ui/`: 0. Die 4 Treffer von `grep '<dialog'` außerhalb von `ui/`, die der Plan nennt, sind Kommentare (`dialogs/EnvironmentDialogs.vue:11`, `dialogs/NewSessionDialog.vue:160`, `search/SearchDialog.vue:3`, `studio/StudioDialogs.vue:6`). [gezählt] [gelesen]
- 78 Dateien heißen `*Dialog.vue` (mit `ModalDialog.vue`); die 22 ohne eigenes `<ModalDialog>` setzen auf eine Schale oder einen anderen Dialog auf (15 auf `WorkflowDialog`). [gezählt]
- `dialogs.confirm(…)`: 32 Aufrufe in 26 Dateien (Regex über `.ts` und `.vue`). `window.confirm`, `alert`, `prompt` des Browsers: 0 (der eine Treffer der Regex, `stores/extension-development.ts:58`, ist eine eigene Funktion `prompt`). [gezählt] [gelesen]

**(c) Varianten.**

- Rahmenklassen an den 108 `ModalDialog`: `modal-dialog` allein 62, mit `form-dialog` 32, mit `question-dialog` 11, alle drei 1, keine der drei 2 (`search/SearchDialog.vue:55`, die Schale der Suche; `workflows/inspector/WorkflowPrompt.vue:124`). 106 tragen eine weitere eigene Klasse (für Breite und Inhalt); 107 verschiedene Klassensätze. [gezählt]
- Kopf: 63 Dateien mit `.dialog-heading`; 77 mit `<h1>` im Dialog, 14 mit `<h2>` und ohne `<h1>`. [gezählt]
- Knopfleiste in 5 Formen: `div.actions` 43, `footer.dialog-actions` 8, `footer.actions` 5, `div.dialog-actions` 2, `footer.actions.control-row` 1. [gezählt]
- Schließen-Knopf im Dialog: `button.close.quiet` 44, `icon-button.close` 3, `icon-button.close.square` 2; 59 Dateien ohne Knopf mit Klasse `close`. [gezählt]

**(d) Am Baustein vorbei.**

- `role="dialog"` auf einem `<div>`: 3. `sessions/SessionPicker.vue:139` (`div.popup.modal-dialog` mit `aria-modal="true"`, eigener Schleier `div.backdrop`, im Stapel als `picker`); `frame/TabAllList.vue:101` und `frame/WorkspaceSwitcher.vue:124` (`div.picker-popover` in `<Teleport to="body">`, ohne `aria-modal`, im Stapel als `picker`). [gezählt] [gelesen]
- Attribut `popover`: 10 Elemente in 10 Dateien (9 `auto`, 1 `manual`). Nur `sessions/NativePopover.vue` meldet sich in derselben Datei im Stapel an (`useOverlay('menu')`); die anderen 9 enthalten weder `useOverlay` noch `usePopupMenu`: `agent-access/AccessStatus.vue:80`, 6 in `agent-inbox/` (etwa `InboxChatActions.vue:79`, `InboxMessageRow.vue:146`), `frame/ProviderQuota.vue:103`, `workflow/ConfigColorPicker.vue:64`. [gezählt: `grep` je Datei] Ein Composable dazwischen sähe die Zählung nicht. [Einschätzung]
- `<Teleport>`: 32 in 29 Dateien, 21 nach `body`, 11 an ein gebundenes Ziel. [gezählt]
- Klassen für Flächen über der Ansicht: 13 Namen (`popup-menu` 4, `picker-popover` 2, `studio-sheet` 2, je 1 `access-popover`, `branch-popover`, `context-popup`, `option-popover`, `native-popover`, `color-popover`, `guide-sheet`, `sidebar-scrim`, `backdrop`, `popup`). [gezählt]

**Anmeldung im Stapel** (`stores/overlays.ts`, Arten `dialog`, `menu`, `search`, `picker`): 11 Aufrufe von `useOverlay` außerhalb des Composables. `ui/ModalDialog.vue:36` (`dialog` oder `search`), `stores/dialogs.ts:113,114` (`dialog`, `search`), `composables/use-whiteboard-keys.ts:15` (`dialog`), `ui/ContextMenu.vue:26`, `composables/use-popup-menu.ts:37` (6 Nutzer), `sessions/NativePopover.vue:9`, `studio-assistants/InterviewMenu.vue:11` (alle `menu`), `frame/TabAllList.vue:39`, `frame/WorkspaceSwitcher.vue:38`, `sessions/SessionPicker.vue:133` (`picker`). [gezählt] [gelesen]

**(e) Zugänglichkeit.**

- Name: 81 `ModalDialog` mit `aria-labelledby`, 26 mit `aria-label`, 1 ohne (die Schale `search/SearchDialog.vue:55`, die Attribute durchreicht). Beispiele: `browser/AreaDialog.vue:44` (`labelledby`), `preview/CodeBlockTools.vue:88` (`label`). [gezählt]
- `role`: 96 ohne (also `dialog` des Elements), 8 `alertdialog`, 4 `dialog` ausdrücklich. 9 mit `aria-describedby`. [gezählt]
- Fokus zurück: 80 setzen `return-focus`, 28 nicht (`browser/AreaDialog.vue:44`, `costs/CostPricesDialog.vue:94`, `dialogs/AskDialog.vue:15`). [gezählt]
- Fokus beim Öffnen: 57 Elemente mit `autofocus` in 48 Dialogdateien (20 `input`, 9 `textarea`, 3 `select`, 25 Knöpfe: 6-mal „Abbrechen“, 3-mal „Schließen“, 3-mal `confirm`); 12 Dialogdateien rufen `.focus(` im Skript; 53 tun in ihrer eigenen Datei keins von beidem. [gezählt] Bei ihnen setzt `showModal` den Fokus, oder ein `autofocus` in einer Kindkomponente, das die Zählung nicht sieht. [Einschätzung] Welcher Knopf bei einer Rückfrage den Fokus bekommt, entscheidet damit jeder Dialog selbst. [Einschätzung]
- `aria-modal` steht genau einmal (`sessions/SessionPicker.vue:142`). [gezählt]
- Von den 10 `popover`-Flächen haben 2 einen Namen (`aria-label`), keine hat ein `role`. [gezählt]

## 3 Hinweise, Alerts, Banner, Toasts

**(a) Aufbau.** `stores/notices.ts` (175 Zeilen) hält alle Hinweise des Fensters: 5 Arten (`window`, `stop`, `ticket`, `board`, `link-failed`), 3 Töne (`success`, `hint`, `error`), Ablaufzeit, Halten bei Maus und Fokus. Drei Komponenten zeigen sie, jede mit eigenem Markup [gelesen]:

- `frame/OperationStack.vue:54,65`: `section.operation` mit `role="status"`, Knopf `button quiet`.
- `workflow/TicketNotices.vue:86`: `div.ticket-notice` mit `:role` (`alert` bei Fehler, sonst `status`), Schließen als `icon-button`.
- `workflow/BoardNotice.vue:17`: `p.notice.board-notice` ohne Rolle am Element (der Behälter `workflow/WorkflowBoard.vue:160` trägt `role="status"`), Schließen als `text-button`.

Dazu die Klasse `.notice-banner` (`components.css:63`, bernsteinfarben): 12 Elemente in 6 Dateien, Rolle 6-mal `alert`, 2-mal `status`, 1-mal gebunden, 3-mal keine. [gezählt] Eine Toast-Komponente gibt es nicht; das Wort `toast` kommt unter `src/renderer/src` nicht vor (0 Treffer in `.vue`, `.ts`, `.css`). [gezählt]

**(b) Zahlen.** `role="alert"`: 292 Elemente in 255 Dateien. `role="status"`: 424 in 326 Dateien. Zusammen 493 Dateien (dieselbe Zahl wie im Plan). `:role` mit `alert` oder `status` im Ausdruck: 8. `aria-live`: 16 Elemente in 16 Dateien, alle `polite`, alle ohne `role`. `aria-atomic`: 1. [gezählt] Die 716 sind nicht alle Hinweise: Nach Klasse und Ausdruck sind 288 Fehlertexte (217 `alert`, 71 `status`), 32 Ladetexte und 26 Leertexte, die auch in Abschnitt 4 und 5 zählen; 370 sind keines davon (73 `alert`, 297 `status`). 2 stehen in Bausteinen (`ui/LoadingNotice.vue:6`, `ui/ConfigDiscardConfirm.vue:19`). [gezählt: dieselben Regex wie in Abschnitt 4 und 5] `useNoticesStore` in 12 `.vue`-Dateien; Aufrufe `notices.show(`, `showNotice(`, `showStopped(`: 65 in 35 Dateien (`.ts` und `.vue`, Regex). [gezählt]

**(c) Varianten.**

- `role="alert"`: Tags `p` 222, `span` 33, `div` 27, `small` 7; 52 Klassensätze. 150 ohne Klasse, dann `error` 30, `problem` 19, `failure` 16, `notice` 11, `error state` 5. [gezählt]
- `role="status"`: Tags `p` 232, `span` 121, `div` 29, `small` 24, `strong` 8; 114 Klassensätze. 207 ohne Klasse, dann `notice` 19, `state` 18, `status` 11, `visually-hidden` 7, `problem` 7. [gezählt]
- Klassen mit `notice`, `banner`, `hint`, `warning`, `note`, `message`: 84 Namen an 318 Elementen in 197 Dateien. Häufigste: `hint` 66, `notice` 66, `note` 23, `key-hint` 14, `notice-banner` 12, `pr-warning` 9, `message` 9, `warning` 8, `banner` 7. [gezählt]
- `.notice` (66 Elemente, 37 Dateien) ist kein globaler Name: Rolle 32-mal keine, 21 `status`, 12 `alert`, 1 gebunden. In `costs/CostPageFrame.vue:106,109,112` stehen alle drei Fälle untereinander. [gezählt]

**(d) Am Baustein vorbei.** Von den 716 Elementen mit Rolle stehen 4 in den Anzeige-Komponenten des Stores, 8 tragen `.notice-banner`, 2 stehen in `ui/`; 702 sind eigene Elemente der Ansicht. [gezählt] „Vorbei“ heißt hier: Für einen Hinweis in der Ansicht gibt es keinen Baustein, an dem sie vorbeigehen könnten; der Store deckt nur die drei Orte unten im Fenster, am Ticket und am Board. [Einschätzung] 150 `scoped`-Blöcke setzen ein eigenes Aussehen für eine der Hinweis-, Fehler- oder Leer-Klassen oder für `[role=…]`; `.notice` wird in 12 Dateien mit Aussehen definiert, `.hint` in 14, `.note` in 12, `.warning` in 9. [gezählt] Von den 150 `role="alert"` ohne Klasse liegen 55 in einer Datei, deren Block eine Regel auf den Tag oder auf `[role]` hat. [gezählt]

**(e) Zugänglichkeit.**

- Drei Wege, etwas anzusagen: `role="alert"` (292), `role="status"` (424), `aria-live="polite"` ohne Rolle (16, etwa `agent-inbox/InboxNewChat.vue:129`, `dialogs/ConfirmDialog.vue:47`, `frame/StartupChecklist.vue:27`). [gezählt]
- Ansagen nur für Bildschirmleser: 7 `role="status"` und 1 `role="alert"` mit `.visually-hidden`. [gezählt]
- `.warning`/`.warn`: 8 Elemente in 8 Dateien, 7 ohne Rolle (`agent-inbox/InboxDeliveryLimits.vue:126`, `dialogs/AskDialog.vue:24`, `sessions/NativeExtensionDialog.vue:126`). [gezählt]
- Schließen eines Hinweises: je Anzeige-Komponente eine andere Knopfart (`button quiet`, `icon-button`, `text-button`). [gelesen]

## 4 Fehler

**(a) Aufbau.** `ui/ErrorDetails.vue` (40 Zeilen) zeigt nur `<details>` mit dem ganzen Fehlertext, wenn `error.details` gesetzt ist; Satz, Rolle, Farbe und Knöpfe stehen beim Nutzer. [gelesen] Gemeinsames CSS für Fehler: `.form-dialog .error`, `.form-dialog .error-row` (`forms.css:46,61`), `.question-dialog .detail.failure` (`dialogs.css:185`), `[aria-invalid='true']` an Feldern (`fields.css:70`), `.text-button` für „Erneut versuchen“ (`buttons.css:193`). [gelesen] 9 Komponenten tragen `Failure`, `Failed`, `Error` oder `Problem` im Namen, darunter `start/FolderFailure.vue`, `dialogs/StartFormFailure.vue`, `sessions/StartFailure.vue`, `browser/GuestProblem.vue`, `interactions/FailureBlock.vue`. [gezählt]

**(b) Zahlen.**

- `<ErrorDetails>`: 7 Vorkommen in 7 Dateien (`dialogs/StartFormFailure.vue:12`, `frame/RasterNotice.vue:29`, `sessions/ReadingView.vue:100`, `sessions/SessionListPage.vue:58`, `start/FolderFailure.vue:15`, `start/StartNotices.vue:44`, `start/StartPage.vue:211`). [gezählt]
- Elemente, deren direkter Text einen Ausdruck mit `error`, `failure`, `failed`, `reason` oder `problem` zeigt: 356 in 301 Dateien; ohne `button`, `template`, `option`, `summary`, `pre` und ohne `ui/` 330 in 289 Dateien. [gezählt: Regex auf `{{ … }}`; der Name im Ausdruck ist eine Heuristik]
- Elemente mit `v-if` auf einen solchen Ausdruck: 257 in 234 Dateien (169 `p`, 23 `div`, 21 `span`). [gezählt]
- Elemente (ohne Knöpfe) mit einer Fehlerklasse: 163 in 142 Dateien; dazu 39 `:class` mit `error`, `failure`, `failed` oder `danger`. [gezählt]

**(c) Varianten.**

- 32 Fehlerklassennamen: `error` 59, `problem` 33, `failure` 25, `failed` 10, `invalid` 5, `git-failure` 5, dann 26 weitere mit 1 bis 3 Vorkommen (`import-problem`, `link-failed`, `stop-failed`, `merge-error`, `commit-failure` …). [gezählt]
- Die 330 Fehlertexte tragen 67 Klassensätze; 161 haben keine Klasse. [gezählt]
- Farbe der Fehlerklassen in `scoped`-Blöcken (79 Regeln in 72 Dateien): `var(--red)` 46, `var(--text)` 7, `var(--muted)` 2, `var(--hidden)` 2, `var(--danger)` 2, `var(--amber)` 1, `var(--mark)` 1. [gezählt]
- Fläche und Rahmen: In den `scoped`-Regeln für Hinweis-, Fehler- und Statusklassen setzen 9 `background: var(--red-bg)` und 4 `border: 1px solid var(--red-line)`. [gezählt]
- „Erneut versuchen“: 50 Knöpfe in 47 Dateien (Ausdruck mit `retry`, `tryAgain` oder `again`), 13 Klassensätze (`button` 19, `button small` 10, `button quiet` 8, `button primary` 3, keine Klasse 2, `text-button` 1) und 29 verschiedene Katalogschlüssel (`words.retry` 7, `t.retry` 6, `t.gitBar.retry` 3, `t.start.retry` 2, `t.costs.page.retry` 1 …). [gezählt]

**(d) Am Baustein vorbei.** `ErrorDetails` steht in 7 von 289 Dateien mit Fehlertext. Ein weiteres `<details>` mit Fehlerbezug gibt es nicht; `<pre>` mit Fehler- oder Ausgabetext: 6 in 6 Dateien (`dialogs/AutopilotStuckRow.vue:69`, `harness-details/HarnessActivity.vue:61`, `sessions/StartSteps.vue:154`). [gezählt] Wie ein gescheitertes Laden aussieht (Satz, Rolle, Ausweg), legt jede Ansicht selbst fest. [Einschätzung]

**(e) Zugänglichkeit.**

- Rolle am Fehlertext (330 Elemente): `alert` 193, `status` 60, keine 76, gebunden 1. [gezählt] Ein Teil der 76 steht in einem Elternteil mit Rolle, etwa `<p>` in `div.failure[role=alert]` (`start/FolderFailure.vue:13,14`). [gelesen] Wie viele, ist nicht gezählt.
- Rolle an Elementen mit Fehlerklasse (163): `alert` 96, `status` 32, keine 33. Dieselbe Klasse `.error` steht mit `role="alert"` (42, etwa `agent-inbox/InboxAlerts.vue:42`, `settings/AccountDefaults.vue:73`), mit `role="status"` (10, etwa `agent-inbox/InboxDeliveryDialog.vue:140`, `settings/ProviderCallExtras.vue:111`) und ohne Rolle (7, etwa `dialogs/NewSessionWorktree.vue:59`, `settings/SettingsNumber.vue:58`). [gezählt]
- 196 der 292 `role="alert"` tragen keine Fehlerklasse. [gezählt]

## 5 Laden und Leer

**(a) Aufbau.** `ui/LoadingNotice.vue` (26 Zeilen): `p.loading-notice[role=status]` mit Kreis (`.spinner` aus `utilities.css:55`, `aria-hidden`) und Wort. [gelesen] Für leere Zustände gibt es weder Komponente noch globale Klasse; 8 Komponenten tragen `Empty` im Namen und gehören je einer Ansicht (`workflow/BoardEmpty.vue`, `sessions/SessionTreeEmpty.vue`, `frame/EmptyPane.vue` …). Skelette gibt es nicht (Klasse `skeleton`: 0). [gezählt]

**(b) Zahlen Laden.**

- `<LoadingNotice>`: 39 in 38 Dateien (`canvas/CanvasView.vue:149`, `costs/CostPageFrame.vue:116`, `frame/PageLoading.vue:15`). [gezählt]
- `.spinner` direkt, ohne `LoadingNotice`: 19 Elemente in 17 Dateien (`dialogs/SandboxMovingDialog.vue:39`, `explorer/ExplorerEntryRow.vue:36`, `frame/StartupChecklist.vue:36`, `sessions/BackgroundStatus.vue:39`); 12 als `spinner small`. [gezählt]
- Elemente mit Ladetext (Ausdruck mit `loading`, `.wait`, `pending`) ohne `LoadingNotice`: 92 in 85 Dateien, davon 12 `button` (Wort am Knopf, solange etwas läuft); ohne `button`, `option`, `summary` 77 in 74 Dateien, 60 davon ohne Klasse. [gezählt: Heuristik über den Namen im Ausdruck]
- `<progress>` 7, `<meter>` 1, `role="progressbar"` 0. Klassen mit `loading`, `busy`, `pending`, `progress`, `waiting`, `working`: 16 Namen an 22 Elementen. [gezählt]

**(c) Zahlen Leer.**

- Elemente mit Leertext (Ausdruck mit `.empty`, `.none`, `.nothing`, `.noX` aus dem Katalog): 237 in 203 Dateien. Darunter 22 `option` (leere Wahl in einer Liste), 4 `button`, 3 `pre`, 7 Überschriften. Nur `p`, `span`, `div`, `li`, `small`, `strong`, `td`, `dd`: 197 in 172 Dateien (`p` 152, `span` 28). [gezählt: Regex auf `{{ … }}`; Heuristik über den Namen im Ausdruck]
- Klassensätze der 197: 94 ohne Klasse, `empty` 20, `notice` 11, `settings-empty` 8, `hint` 8, `none` 7, `muted` 5; 45 verschiedene. [gezählt]
- Klassen mit `empty`, `none`, `nothing`, `placeholder`, `no-…`: 31 Namen an 105 Elementen in 75 Dateien (`empty` 42, `settings-empty` 10, `none` 10, `placeholder` 6, dann `side-empty`, `git-empty`, `list-empty`, `cost-empty`, `tab-all-empty`, `filter-empty`, `review-empty`, `board-empty`, `no-hits`, `no-matches` …). [gezählt]
- `.empty` wird in 19 Dateien im `scoped`-Block mit Aussehen definiert (etwa `autopilot/AutopilotFeaturePick.vue:148`: `margin: 0; padding: 6px; color: var(--muted); font-size: var(--text-s)`). [gezählt] [gelesen]

**(d) Am Baustein vorbei.** Laden: 77 Texte und 19 Kreise neben 39 `LoadingNotice`. Leer: alle 197, weil es keinen Baustein gibt. [gezählt]

**(e) Zugänglichkeit.**

- Ladetext ohne Baustein (77): 40 ohne Rolle (`browser/ElementListDialog.vue:39`, `canvas/CanvasFileBody.vue:67`, `costs/CostPricesDialog.vue:123`), 35 mit `role="status"` (`agent-inbox/InboxTranscriptDialog.vue:45`, `frame/WorkspacePickerResults.vue:32`), 2 `alert`. `LoadingNotice` sagt immer `status`. [gezählt]
- Kreis allein: 18 von 19 mit `aria-hidden`, keiner mit eigener Rolle; ob ein Wort daneben steht, ist nicht gezählt. [gezählt]
- `aria-busy`: 22 Elemente in 19 Dateien (`agent-inbox/InboxArtifactPreview.vue:21`, `canvas/CanvasView.vue:157`, `dialogs/ConfirmDialog.vue:47`). [gezählt]
- Leertext (197): 172 ohne Rolle, 22 `status` (`git-bar/ReviewFileMenu.vue:44`, `git-review/GitCenterPaths.vue:50`), 2 `alert`, 1 `presentation`. Von den 42 `.empty` haben 40 keine Rolle. [gezählt]

## 6 Formularfelder

**(a) Aufbau.** Keine Feld-Komponente. `fields.css` gestaltet die Elemente `input`, `select`, `textarea`, Häkchen, Wahlknöpfe, Regler, `progress` und die Dateiauswahl global über `:where()`: Ein Feld ohne Klasse ist damit der gemeinsame Weg. `forms.css` gibt unter `.form-dialog` die Namen `.field`, `.caption`, `.hint`, `.error`, `.path`, `.dialog-note`, `.error-row`, `.toggle`, dazu global `.check-toggle`. `components.css` hat `.search-field`, `.field-key`, `.combobox-results`. [gelesen] `settings/SettingsRow.vue` ist eine Zeile der Einstellungen mit `<label>` (nur dort). 42 Dateien heißen `*Field*`, `*Input*` oder `*Select*`; sie sind fachlich (etwa `interactions/NumberField.vue`, `workflow/TicketColumnSelect.vue`). [gezählt: Dateiname] [gelesen: `SettingsRow.vue`]

**(b) Zahlen.** `<input>` 456 in 295 Dateien, `<select>` 294 in 199, `<textarea>` 122 in 105; zusammen 436 Dateien. `input` nach `type`: `checkbox` 155, ohne `type` 109, `text` 76, `radio` 36, `search` 35, `number` 22, `range` 7, `date` 5, `file` 4, `url` 3, `password` 1, 2 gebunden. Textfelder (ohne Häkchen, Wahlknopf, `file`, `range`, `color`, `hidden`): 670 in 358 Dateien. `<label>` 616, davon 30 mit `for`. `<form>` 103, `<fieldset>` 60, `<legend>` 41. [gezählt]

**(c) Varianten.**

- Klassen an Textfeldern: 559 ohne Klasse, 108 mit eigener Klasse, 3 nur `:class`; 94 verschiedene Klassennamen (`search` 5, `inbox-select` 5, `setting-input` 3, `import-select` 3, sonst fast alle einmal). [gezählt]
- Elternteil eines Textfelds: `label` ohne Klasse 222, `label.field` 178, `SettingsRow` 45, Wurzel der Komponente 20, `div.filters` 14, `form` 11, `span.search-field` 7; 127 verschiedene. [gezählt]
- `<label>`: 322 ohne Klasse, `field` 176, `choice` 16, `check` 9, `check-toggle` 8, `toggle` 7; 61 Klassensätze. [gezählt]
- `.caption`: 194 Elemente in 99 Dateien, als `span` 172, `p` 9, `legend` 6, `label` 3. [gezählt]

**(d) Am Vokabular vorbei.** Eine Klasse an einem Feld ist kein „vorbei“: `fields.css` gestaltet das Element. Vorbei geht, wer das Aussehen im eigenen Block neu setzt.

- `.field` steht in 89 Dateien, `.caption` in 99; `forms.css` gestaltet beide nur unter `.form-dialog`. Nur 16 der 89 Dateien enthalten selbst `.form-dialog`, 11 weitere stehen unter einer Dialog-Schale (`WorkflowDialog`, `WhiteboardDialog`). 18 Dateien definieren `.field` im `scoped`-Block neu, 17 `.caption`, 16 `.hint`, 18 `.error`, 19 `.path`. [gezählt] Bei den übrigen kommt `.form-dialog` vom Elternteil oder die Regel aus einer Nachbar-`.css`; nicht einzeln geprüft. [Einschätzung]
- 89 `scoped`-Regeln in 75 Dateien setzen Aussehen auf dem Element `input`, `select` oder `textarea`, 22 weitere in 14 Dateien auf einer eigenen Feldklasse; zusammen 87 Dateien. Beispiele: `agent-inbox/InboxArtifact.vue:92`, `canvas/CanvasStyleSection.vue:66` (`min-height: 26px; padding: 2px 6px; background-color: var(--base)`), `git-bar/ReviewFileMenu.vue:64`, `agent-inbox/InboxFilters.vue:131`. [gezählt] [gelesen: erstes Beispiel]

**(e) Zugänglichkeit.**

- Beschriftung der 670 Textfelder: in `<label>` 422, `aria-label` 166, im Slot von `SettingsRow` 44, `label for=id` 27, `aria-labelledby` 6, Wurzel einer Komponente 5. Beispiele: `browser/AreaDialog.vue:58` (`label.field`), `browser/BrowserNavBar.vue:116` (`aria-label`), `git-bar/GitNewBranchDialog.vue:56` (`for`). [gezählt]
- Häkchen und Wahlknöpfe (191): in `<label>` 167, `SettingsRow` 14, `aria-label` 9, 1 ohne erkennbare Beschriftung (`workflows/monitor/CalledPermissions.vue:23`). [gezählt]
- `placeholder`: 99 Felder. [gezählt]
- Ungültig: `aria-invalid` an 43 Elementen in 32 Dateien; 14 davon mit `aria-describedby`, 29 ohne (`browser/AreaDialog.vue:60`, `canvas/CanvasToolbar.vue:68`, `interactions/NumberField.vue:37`). `aria-errormessage`: 0. [gezählt]
- Meldung am Feld: 69 Elemente mit Fehlerklasse in 58 Dateien mit Feldern; Rolle `alert` 44, `status` 15, keine 10; 9 haben eine `id` als Ziel für `aria-describedby`; 12 Klassensätze. [gezählt]
- Pflicht: `required` an 68 Textfeldern, `aria-required` 2-mal. [gezählt]

## 7 Schalter und Häkchen

**(a) Aufbau.** `ui/SwitchButton.vue` (125 Zeilen): `button[role=switch]` mit Wort, `aria-checked`, zusammengesetztem `aria-label`, eigener Leertaste. [gelesen] Häkchen sind `<input type="checkbox">` mit dem Aussehen aus `fields.css:84`; `.check-toggle` (`forms.css:74`) ordnet Häkchen, Beschriftung und Hinweis an. [gelesen]

**(b) Zahlen.** `<SwitchButton>`: 2 Vorkommen (`workflow/EpicRow.vue:134`, `workflow/FeatureRows.vue:182`). Häkchen: 155 in 125 Dateien. Wahlknöpfe: 36 in 23 Dateien. `role="switch"` gibt es nur in `SwitchButton.vue:31`. Elemente mit `aria-pressed`: 145 in 104 Dateien (144 Knöpfe; 34 davon in `.segmented`). [gezählt]

**(c) Varianten.**

- Elternteil eines Häkchens: `label` ohne Klasse 69, `SettingsRow` 15, `label.check` 9, `label.toggle` 7, `label.check-toggle` 6, `label.metadata` 5, `label.option` 3; 42 verschiedene. 148 Häkchen ohne eigene Klasse. [gezählt]
- Elemente mit `aria-pressed`: 51 Klassensätze; ohne Klasse 45, `button quiet` 26, `button small` 9, `button` 8. [gezählt]
- Klassen mit `toggle` oder `switch`: 35 Namen (`check-toggle` 11, `toggle` 10, `switch-list` 4, `section-toggle` 4, `switch-row` 3, `switch-line` 3 …). [gezählt]

**(d) Am Baustein vorbei.** Das Häkchen ist über `fields.css` selbst der gemeinsame Weg; ein „vorbei“ gibt es hier nur bei der Anordnung: `.check-toggle` umgibt 9 von 155 Häkchen. [gezählt] An-und-Aus zeigt die Oberfläche auf drei Wegen: Häkchen (155), Element mit `aria-pressed` außerhalb von `.segmented` (111), `SwitchButton` (2). [gezählt] Welcher Weg wofür gilt, steht in keiner der gelesenen Regeln. [Einschätzung]

**(e) Zugänglichkeit.** `aria-checked`: 8 Elemente (4 `menuitemradio`, 1 `radio`, 1 `menuitemcheckbox`, 1 `switch`, 1 gebundene Rolle). Beispiele für die drei Wege: `agent-inbox/InboxComposer.vue:194` (Häkchen in `label`), `agent-inbox/InboxReadingPane.vue:41` (`button` mit `aria-pressed`), `workflow/EpicRow.vue:134` (`SwitchButton`). [gezählt]

## 8 Menüs und Kontextmenüs

**(a) Aufbau.** `ui/ContextMenu.vue` (177 Zeilen): `div.context-menu[role=menu]` an einer Position, Einträge aus dem Register (`menus/menu-items.ts`), Tasten über `menuKey`, Fokus zurück, im Stapel als `menu`. [gelesen] `composables/use-popup-menu.ts`: ein Menü an einem Knopf (offen oder zu, Klick daneben, Tasten wie im Kontextmenü, Stapel). [gelesen] CSS: `.popup-menu` und `.menu-item` (`buttons.css:212,229`), `.menu-shortcut`, `.picker-popover` (`components.css`). [gelesen]

**(b) Zahlen.** `<ContextMenu>`: 15 in 15 Dateien. `usePopupMenu(`: 6 `.vue`-Dateien. `role="menu"`: 11 Elemente in 11 Dateien. `role="menuitem*"`: 19 in 12 Dateien (14 `menuitem`, 4 `menuitemradio`, 1 `menuitemcheckbox`). 13 Komponenten heißen `*Menu`. `@contextmenu`: 20 Elemente in 20 Dateien. `aria-haspopup`: 52 in 48 Dateien (`dialog` 33, `menu` 18, 1 gebunden). `role="listbox"` 7, `role="option"` 8, `role="combobox"` 3. `<details>`: 178 in 152 Dateien (aufklappbare Bereiche, nicht als Menü geprüft). [gezählt]

**(c) Varianten.**

- Die 11 `role="menu"`: `div.menu.popup-menu` 2, `div.menu-items` 2, `div.menu` 2, je 1 `div.branch-popover`, `div.commit-menu`, `div.picker`, `div` ohne Klasse und `div.context-menu` (der Baustein `ui/ContextMenu.vue:83` selbst). Außerhalb von `ui/` also 10 Menüs mit 7 Klassensätzen. [gezählt]
- Die 19 Einträge: `button.menu-item` 8, `button.menu-item` mit Zusatzklasse 2 (`branch-item`, `danger`), `button` ohne statische Klasse 4 (einer davon der Eintrag in `ui/ContextMenu.vue:95`), `button.item` 2, `button.button.quiet` 1, `button.favorite` 1, 1 Komponente (`SessionFilterItem`). Außerhalb von `ui/` 18 Einträge in 11 Dateien. [gezählt]
- Die 13 `*Menu`-Komponenten nach Technik (je Datei, `grep`): 3 setzen auf `ContextMenu` (`frame/PaneMenu.vue`, `frame/MoveToTabMenu.vue`, `terminal/ShellRowMenu.vue`), 3 auf `usePopupMenu` (`git-bar/GitBranchMenu.vue`, `sessions/SessionFilterMenu.vue`, `workflow/TicketStatusMenu.vue`), 1 auf `useOverlay` direkt (`studio-assistants/InterviewMenu.vue`), 5 zeigen in ihrer Datei keines davon (`workflow/BacklogMoreMenu.vue`, `workflow/BoardNewMenu.vue`, `sessions/NativeOptionMenu.vue`, `preview/FilePaneMenu.vue`, `git-bar/ReviewFileMenu.vue`), 1 ist `ContextMenu` selbst. `git-bar/ReviewFileMenu.vue` ist dem Markup nach kein Menü (Filterfelder und Liste). [gezählt] [gelesen: `ReviewFileMenu.vue`, `GitBranchMenu.vue`]

**(d) Am Baustein vorbei.**

- Außerhalb von `ui/` tragen 8 von 10 `role="menu"` `.popup-menu` nicht und 8 von 18 Einträgen `.menu-item` nicht (`sessions/NativeOptionGroup.vue:14`, `start/FolderSwitcher.vue:169`, `studio-assistants/InterviewActorPicker.vue:36`). [gezählt]
- `git-bar/GitBranchMenu.vue:270` definiert `.menu-item` im `scoped`-Block mit anderen Maßen als `buttons.css:229`. [gelesen]
- 7 der 10 `popover`-Flächen heißen dem Klassennamen nach Menü oder Auswahl (`chat-menu`, `recipient-menu`, `inbox-action-menu` 3-mal, `reference-options`, `color-popover`); keine trägt `role="menu"`, keine meldet sich in ihrer Datei im Stapel an. [gezählt]

**(e) Zugänglichkeit.**

- 8 der 11 `role="menu"` haben `aria-label` oder `aria-labelledby` (außerhalb von `ui/` 7 von 10). [gezählt]
- Auslöser mit `aria-haspopup="menu"` (18): 14 mit `aria-expanded`, 8 mit `aria-controls`; ohne `aria-expanded`: `frame/TitleBarShell.vue:81`, `preview/FilePaneMenu.vue:36`, `sessions/SessionOverviewRow.vue:51`. [gezählt] Bei einem Kontextmenü an einer Position gibt es keinen aufgeklappten Zustand am Auslöser; welche der 4 so gemeint sind, ist nicht geprüft. [Einschätzung]
- Tasten: `menuKey(` in 4 `.vue`-Dateien, sonst über `ContextMenu` und `usePopupMenu`; die `popover`-Menüs der Inbox nutzen das Verhalten des Browsers. [gezählt] [Einschätzung]

## 9 Reiter, Tooltips, Abzeichen

### Reiter

**(a) Aufbau.** Keine Komponente. `.segmented` (`buttons.css:257`) ist der Umschalter aus Segmenten; `dialogs.css:73` beschreibt `.config-tabs` als Reiter unter dem Dialogkopf. [gelesen]

**(b) bis (d) Zahlen.** `role="tablist"`: 5 in 5 Dateien, jede mit eigener Klasse: `frame/TabBar.vue:168` (`div.tab-row`), `browser/BrowserTabBar.vue:57` (`div.tabbar`), `search/AppSearch.vue:151` (`div.search-footer`), `settings/SettingsTemplates.vue:39` (`div.segmented.templates-tabs`), `studio/StudioSegmentTabs.vue:25` (`div.segment-tabs.segmented`). `role="tab"`: 3-mal `button` ohne Klasse, 2-mal `div`. `role="tabpanel"`: 2. `.segmented`: 30 Elemente in 27 Dateien, Rolle `group` 25, `tablist` 2, keine 3. `.config-tabs`: 0 Nutzer (`grep` über `src`, `tests`, `packages`, `scripts` findet den Namen nur in `styles/dialogs.css`; 5 Regeln ohne Abnehmer). Klassen mit `tab` oder `tabs`: 31 Namen. [gezählt]

**(e) Zugänglichkeit.** Alle 5 Reiter haben `aria-selected` und `tabindex`; `aria-controls` haben 2 (`frame/TabBar.vue:178`, `settings/SettingsTemplates.vue:45`); einen `keydown`-Zuhörer haben 2 Leisten und 2 Reiter, `search/AppSearch.vue:151` im Markup keinen. Die 37 Knöpfe in `.segmented` nutzen `aria-pressed` (34), `aria-selected` (2) oder nichts (1). `.segmented` ohne Rolle: `sessions/NativeChangeDetail.vue:32`, `sessions/NativeChangeHeading.vue:46`, `sessions/NativeGitDialog.vue:78`. [gezählt]

### Tooltips

**(a) Aufbau.** Kein eigener Baustein: Der Tooltip ist das Attribut `title`. [gezählt: keine Komponente `*Tooltip`, 1 Datei `sessions/SessionTreeTip.vue`]

**(b) bis (d) Zahlen.** `title` an HTML-Elementen: 449 in 261 Dateien, alle gebunden (`:title`), keiner statisch (Texte kommen aus dem Katalog). Nach Tag: `button` 276, `span` 90, `time` 13, `p` 13, `div` 11. An Komponenten als Prop: 107 (nicht als Tooltip prüfbar). Eigene Tooltips mit `role="tooltip"`: 3, je anders gebaut: `sessions/SessionTreeTip.vue:49` (`div.tip`, eigene Position), `preview/LinkExcerpt.vue:8` (`div.link-excerpt`), `terminal/TerminalLinkLayer.vue:14` (`p.link-tip` in `<Teleport>`). [gezählt]

**(e) Zugänglichkeit.** 157 `title` stehen an Elementen, die ohne `tabindex` nicht fokussierbar sind (etwa `agent-inbox/InboxAgentMark.vue:12`, `dialogs/AutopilotTicketRow.vue:20`, `explorer/ExplorerEntryRow.vue:39`): Die Tastatur erreicht diesen Text nicht. An 145 Elementen ist `title` derselbe Ausdruck wie `aria-label`, an 55 ein anderer. `aria-describedby`: 71 Elemente. [gezählt] [Einschätzung: Folge für die Tastatur]

### Abzeichen, Chips, Statuswörter

**(a) Aufbau.** `ui/StatusParts.vue` (Zustand aus mehreren Wörtern mit „·“), `ui/SandboxChip.vue` (ein fester Chip), `.quiet-badge` (`components.css:529`), `.chip-button` (`buttons.css:168`), dazu `sessions/status.css` (118 Zeilen: `status-<status>` setzt `--status-color`, mit `.status-dot` und `.status-word`). [gelesen]

**(b) bis (d) Zahlen.** `<StatusParts>` 2 in 2 Dateien, `<SandboxChip>` 4 in 4, `.quiet-badge` 2 in 2, `.chip-button` 5. Klassen mit `chip`, `badge`, `pill`, `tag`: 15 Namen an 31 Elementen in 23 Dateien (`chip` 10, `chip-button` 5, je 1 bis 2 `tag`, `badge`, `page-chip`, `provider-badge`, `review-chip`, `missing-tag` …). Klassen mit `status`, `state`, `dot`: 61 Namen an 300 Elementen in 190 Dateien: `state` 91, `status-word` 40, `status-dot` 37, `status` 37, `status-label` 14, `status-needs-you` 10, `dot` 10, dann 54 weitere (`settings-section-state`, `stage-state`, `epic-state`, `lock-state`, `tab-status`, `cost-status` …). 16 Komponenten heißen `*Status`, `*Chip`, `*Badge` oder `*Dot` (etwa `sessions/ProviderBadge.vue`, `workflow/TemplateChip.vue`, `frame/TabStatus.vue`, `workflow/BoardStageDot.vue`). `.state` wird in `scoped`-Blöcken 85-mal als Subjekt einer Regel gesetzt, `.status` 34-mal. [gezählt]

**(e) Zugänglichkeit.** Punkte (`.dot`, `.status-dot` …): 42 Elemente in 38 Dateien, 37 mit `aria-hidden`. `.state` ist zugleich Statuswort, Fehlertext und Leertext: `agent-inbox/InboxAlerts.vue:42` (`error state` mit `role="alert"`), `browser/ElementListDialog.vue:40` (`p.state` für „leer“), `browser/BrowserTabBar.vue:71`. [gezählt] [gelesen: `ElementListDialog.vue`]

## Abgleich mit den Zahlen im Plan

`specs/komponenten-bibliothek.md` (gezählt auf `5407e1901` mit `grep`) nennt: 922 von 1491 Dateien mit `<button`, 493 mit `role="alert"` oder `role="status"`, `ModalDialog` in 109 Dateien, `LoadingNotice` in 37, `ContextMenu` in 15, `ErrorDetails` in 7, `SwitchButton` und `StatusParts` in je 2, „4 ein `<dialog>` außerhalb von `ui/`“, 53 Dateien mit einer Klasse für Hinweis oder Banner. [gelesen]

- Bestätigt: 922, 493, 15, 7, 2, 2. [gezählt]
- `ModalDialog`: 108 Dateien mit dem Tag, 109 mit dem Import. `LoadingNotice`: 38 Dateien mit dem Tag (39 Vorkommen). [gezählt]
- Abweichung: Rohe `<dialog>` außerhalb von `ui/` gibt es 0; die 4 `grep`-Treffer sind Kommentare. [gezählt] [gelesen]
- Die 53 lassen sich ohne das Muster von damals nicht nachzählen; hier: `.notice` in 37 Dateien, `.notice-banner` in 6, Klassen mit `notice`, `banner`, `hint`, `warning`, `note`, `message` in 197. [gezählt]

## Grenzen der Zählung

1. **Nur Vorlagen.** Gezählt ist, was in `<template>` steht. Render-Funktionen (`h('button'`: 0 Treffer unter `src/renderer/src`), `v-html` (2 Dateien) und `<component :is>` (60 Stellen) sieht die Zählung nicht oder nur als `component`.
2. **Statische Klassen.** Klassensätze sind die statischen Klassen; `:class` zählt nur dort mit, wo es genannt ist (`primary`, gemeinsame Knopfklassen, Fehlerklassen), und dann als Regex auf den Ausdruck.
3. **Eine Datei, kein DOM.** Vorfahren gelten nur innerhalb einer Datei. Steht `.form-dialog`, `.segmented`, `role="alert"` oder ein `<label>` im Elternteil einer anderen Komponente, zählt das Element als „ohne“. Umgekehrt landen Klassen und Attribute, die ein Aufrufer an die Wurzel einer Komponente gibt, nicht in der Zeile der Wurzel (137 `<button>` an der Wurzel einer Komponente).
4. **Text aus dem Katalog.** UI-Text kommt aus `src/shared/i18n/`; „Keine …“ steht nie in einer Vorlage. Fehler-, Lade- und Leertexte (330, 77, 197) sind über den Namen im Ausdruck erkannt (`error`, `failure`, `reason`, `loading`, `empty`, `none`, `retry` …). Das findet nur direkte `{{ … }}` eines Elements, keine Texte aus Props oder berechneten Werten mit anderem Namen, und trifft auch Ausdrücke, die nur so heißen. Diese Zahlen sind Größenordnungen.
5. **„Nur Symbol“.** Streng gezählt, wenn der Inhalt nur aus `AppIcon`, `svg`, `img` besteht (218). Die weite Zählung (269) nimmt auch Knöpfe mit einer Komponente als Inhalt, die selbst Text zeichnen kann.
6. **CSS per Regex.** Regeln sind mit `Selektor { … }` zerlegt, das Subjekt ist der letzte Teil des Selektors. `:deep()`, `:is()`, `:where()` und lange Selektorlisten können falsch zugeordnet sein. „Eigenes Aussehen“ heißt: Die Regel setzt eine der genannten Eigenschaften; ob der Wert vom gemeinsamen abweicht, ist nur an den Beispielen gelesen. Eine Regel mit nur `color: var(--muted)` zählt mit.
7. **Klasse am Knopf in derselben Datei.** Die Gruppe „eigene Klasse eines Knopfs“ trifft auch Namen wie `row` oder `title`, die in derselben Datei zusätzlich an anderen Elementen stehen.
8. **Nachbar-CSS.** Die 52 `.css`-Dateien unter `components/` (4784 Zeilen) sind nur in der Summe und für Knopf-Subjekte gezählt; welche Datei sie lädt, ist nicht aufgelöst.
9. **Primärer Knopf.** „Mehr als einer je Datei“ ist nicht „mehr als einer je Ansicht“: `v-if`-Zweige schließen sich aus, und eine Ansicht besteht aus vielen Dateien. Ein Verstoß gegen die Regel aus DESIGN.md ist damit weder belegt noch ausgeschlossen.
10. **Anmeldung im Stapel.** Geprüft ist je Datei, ob `useOverlay(` oder `usePopupMenu(` im Skript steht. Ein anderes Composable oder der Elternteil kann anmelden.
11. **Zugänglichkeit nur aus dem Markup.** Rollen, Namen und Fokus sind aus Attributen gelesen. Nichts lief: Was ein Bildschirmleser ansagt, wohin der Fokus tatsächlich geht und ob eine Tastatur jeden Weg findet, ist nicht geprüft.
12. **Stichproben.** Je Muster sind 2 bis 6 Dateien geöffnet worden; alles andere ist Zählung. Jede Beispielzeile stammt aus der Zählung und ist nur dort [gelesen], wo es dabeisteht.
13. **Umfang.** Gezählt ist `src/renderer/src/`. Die Clickdummys unter `.scratch/**/prototype/` und `scripts/clickdummy/` (rund 100 `.vue`-Dateien) sowie `packages/extension-api` sind nicht dabei.
