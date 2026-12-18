---
stage: build
---

# 47: E2E Job 06 „Nebeneinander arbeiten“ als Journeys

**Früher:** `technik/211`

**What to build:** Die Fälle aus 14-datei-neben-vollbild, 14b bis 14f, 16-popup-ziehen, 29-daneben-neu, 31-workspace-ansichten unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/06-nebeneinander-arbeiten/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 06. Eigene Dateien: 14-datei-neben-vollbild, 14b bis 14f, 16-popup-ziehen, 29-daneben-neu, 31-workspace-ansichten.

## Abnahmekriterien

- [x] `tests/e2e/jobs/06-nebeneinander-arbeiten/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [ ] `MINIMAP_E2E_GREP='Nebeneinander arbeiten' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 42 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/30-ziehen-in-shell.e2e.mjs` gehört zu Job 06 (Datei daneben öffnen), übergeben von 42. Die Datei enthält nur noch ihn:

- „am Rand des Feldes öffnet eine Datei daneben, die Shell bekommt nichts (terminal/61)“, `30-ziehen-in-shell.e2e.mjs:35`

Ist er eingeordnet, fällt die Datei weg.

### Übergabe von 44 (14. Dezember 2026)

Ein Fall aus `tests/e2e/fake/22b-session-baum-menue.e2e.mjs` gehört zu Job 06 (Breite der Seitenleiste und gewählter Reiter bleiben über einen Neustart: „die Anordnung behalten“), übergeben von 44:

- „ändert die Breite der Seitenleiste mit Maus und Tastatur; Breite und Reiter „Sessions“ bleiben über einen Neustart“, `22b-session-baum-menue.e2e.mjs:134`

Hilfen: `tests/e2e/support/session-tree.mjs`. Die Datei enthält daneben Fälle für 48 und 51.

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, der Test ist neu geschrieben (vor dem Löschen einmal rot gesehen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/06-nebeneinander-arbeiten/job.md` (UC 1 bis 6, J1 bis J11). Unit-Pfade ohne Vorsilbe liegen unter `tests/unit/renderer/src/`. Teile eines zusammengesetzten Falls stehen mit „·“.

**`14-datei-neben-vollbild.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14-a „fügt über das Menü in die aktive Session ein, auch wenn ein Feld mit Datei aktiv ist“ | 14:97 | 3 | `terminal/insert-target.test.ts:36`, `stores/terminals.sessions.test.ts:316`; Menü und Ziehen aufs Terminal als Grenze: Job 05, UC 2 und UC 1 |
| 14-b „zeigt beim Ziehen an den Rand eine Vorschau und lässt das Vollbild bei Abbruch, wie es war“ | 14:127 | | |
| · Vorschau „Rechts öffnen“, noch ein Feld | | 1 | UC 1 J1 „README.md steht neben der Session …“, Schritt 2 |
| · Zone verlassen, Abbruch | | 3 | `components/frame/EdgeDropZones.test.ts:87`, `:108`; `stores/view.test.ts:24` |
| 14-c „öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin“ | 14:164 | | |
| · Loslassen, Tastatur nur an die aktive Hälfte, kein Pfad im Terminal | | 1 | J1, Schritte 3 bis 5 und 10 |
| · vier Randzonen auch geteilt | | 3 | `components/frame/EdgeDropZones.test.ts:47` |
| · Dateisuche öffnet neben der aktiven Session | | 3 | `stores/terminals.once.test.ts:96` |
| 14-d „behält mit ◀ Raster die Teilung hinter dem Raster und lässt die Session angehängt“ | 14:215 | 1 | J1, Schritte 8 und 9 |
| 14-e „verschiebt den Teiler bis zur Mindestbreite von 240 px und beginnt jede Teilung bei 50/50“ | 14:233 | | |
| · Teiler ziehen, Tastatur bleibt in der Session | | 1 | J1, Schritte 6 und 7 |
| · Mindestbreite, Home und Pfeile, neue Teilung 50/50 | | 3 | `components/frame/SplitDivider.test.ts:31`, `:59`, `:78`; `stores/view.test.ts:85`, `:105` |
| 14-f „teilt auch Datei + Datei“ | 14:335 | 3 | UC 4 J6 und UC 5 J8 (Datei neben Datei); `stores/view.test.ts:36` |

**`14b-felder-teilen-und-vergroessern.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14b-a „teilt in zwei Richtungen zu drei Feldern; ✕ gibt den Platz an den Nachbarn“ | 14b:83 | | |
| · „Rechts daneben öffnen“, „Darunter öffnen“, waagerechter Teiler | | 1 | UC 3 J5 „Drei Felder entstehen über das Menü …“, Schritte 2 bis 4 |
| · ✕ gibt den Platz an den Nachbarn; das letzte Feld bleibt leer | | 3 | `frame/layout.test.ts:115`; `frame/main-view.advance.test.ts:58`; J8 Schritt 11 |
| 14b-b „ein leeres Feld bietet Session, neue Session, neues Terminal und Datei; Abbrechen lässt es leer“ | 14b:131 | 3 | `components/frame/EmptyPane.test.ts:22`, `:52`; `components/sessions/SessionPicker.test.ts:338`; `components/search/AppSearch.files.test.ts:143`; „Datei wählen“ als Weg: J7 Schritt 3 |
| 14b-c „teilt … bis 13 Felder: Mindestgröße, der Hauptbereich rollt, das neue Feld ist zu sehen“ | 14b:166 | | |
| · keine Grenze, Mindestgröße, Rollen | | 3 | `stores/view.test.ts:209`; `sessions/split-view.panes.test.ts:11`, `:56` |
| · das neue Feld ist zu sehen | | 2 neu | `components/frame/LayoutArea.test.ts`, describe „das aktive Feld kommt ins Bild …“ |
| 14b-d „am äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite“ | 14b:195 | 3 | `frame/layout.test.ts:282`, `:290`; `components/frame/EdgeDropZones.test.ts:230`; `stores/drag.new.test.ts:139` |
| 14b-e „Kürzel und Knopf vergrößern das aktive Feld und stellen die Anordnung samt Teilerlage wieder her“ | 14b:276 | | |
| · Kürzel über das Menü, wiederherstellen | | 1 | J5, Schritte 8 und 9 |
| · Knopf, Teilerlage | | 3 | `components/frame/LayoutArea.test.ts:196`; `stores/view.test.ts:245` |
| 14b-f „das Terminal im vergrößerten Feld passt seine Größe an und bleibt angehängt“ | 14b:306 | 3 | `composables/use-xterm.test.ts:122`, `:141`; angehängt nach Vergrößern: J5 Schritt 11 |

**`14c-feld-verschieben-und-einmal.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14c-a „Kopfzeile auf die Randzone eines Feldes ziehen: Das Feld wandert, der alte Platz geht an den Nachbarn“ | 14c:112 | 1 | J5, Schritte 5 und 6; Nachbar: `frame/layout.test.ts:380` |
| 14c-b „an den äußeren Rand: Spalte …, Zeile …“ | 14c:146 | 3 | `stores/terminals.sessions.test.ts:466`; `frame/layout.test.ts:406` |
| 14c-c „Loslassen in der Mitte eines Feldes, am eigenen Platz oder außerhalb ändert nichts“ | 14c:173 | 3 | `stores/terminals.sessions.test.ts:473`; `frame/layout.test.ts:423`; `sessions/split-view.panes.test.ts:78` |
| 14c-d „die Knöpfe der Kopfzeile starten kein Ziehen“ | 14c:202 | 3 | `components/frame/EmptyPane.test.ts:120` |
| 14c-e „der Griff hat einen Namen; mit einem Feld gibt es keinen“ | 14c:216 | 3 | `components/frame/EmptyPane.test.ts:111`, `:144` |
| 14c-f „Ziehen aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her“ | 14c:235 | 3 | `stores/terminals.sessions.test.ts:483` |
| 14c-g „eine Session im Terminal wandert, ohne sich neu aufzubauen“ | 14c:255 | 1 | J5, Schritt 6 (Marke am Element des Terminals) und Schritt 11 |
| 14c-h „Explorer: Eine Datei im Feld trägt „im Feld“, geht nur aufs Terminal und öffnet sich nicht zweimal“ | 14c:375 | | |
| · „· im Feld“ an der Zeile | | 1 | J5, Schritt 3 |
| · „Feld aktivieren“, „daneben“ gesperrt, kein zweites Öffnen | | 3 | `tests/unit/main/explorer/entry-menu.test.ts:146`; `stores/terminals.once.test.ts:51`, `:133` |
| · Klick zeigt die Detailansicht, Dateisuche öffnet daneben | | 3 | `stores/view.test.ts:323`; `stores/terminals.once.test.ts:96` |
| 14c-i „Session-Baum: Eine Session im Feld trägt „im Feld“ und bleibt klickbar; freie Sessions lassen sich an den Rand ziehen“ | 14c:423 | | |
| · „im Feld“ im Namen, ziehbar | | 2 neu | `components/sessions/SessionTree.link.test.ts`, describe „eine Session im Feld“ |
| · freie Session an den Rand, fremde als Leseansicht, äußerer Rand | | 3 | `stores/terminals.once.test.ts:221`; `stores/terminals.sessions.test.ts:154`, `:466` |

**`14d-anordnung-merken.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14d-a „Zurück zum Raster fragt nicht; „Workspace öffnen“ bringt … unverändert zurück“ | 14d:64 | | |
| · Raster ohne Rückfrage, Miniatur, `layouts.json`, Fenster schließen fragt, Speichern | | 1 | UC 4 J6 „Felder, Teiler und Ungespeichertes stehen nach dem Raster unverändert wieder da“ |
| · „Alle Sessions“, Beenden der App fragt, Kachel daneben | | 3 | `components/frame/EnvironmentView.drawer.test.ts:73`; `stores/leave-guards.test.ts:82`, `:90`; `tests/unit/main/windows/leave.test.ts:42`; `components/frame/EnvironmentView.keys.test.ts:83` |
| 14d-b „eine geänderte Canvas fragt beim Zurück zum Raster nicht und steht unverändert wieder da“ | 14d:155 | 3 | `stores/terminals.test.ts:320`; Weg über das Raster: J6 |
| 14d-c „eine Kachel öffnet die Detailansicht; der Workspace bleibt bis nach dem Neustart erhalten“ | 14d:202 | 1 | UC 4 J7 „Anordnung, Breite und Reiter der Seitenleiste stehen nach dem Neustart wieder da“; Detailansicht: `components/frame/EnvironmentView.keys.test.ts:83`; leere Felder: `frame/layout-memory.test.ts:69` |
| 14d-d „die Dateisuche öffnet ein neues Feld rechts neben dem aktiven; ist es zu schmal, darunter“ | 14d:283 | 3 | `stores/terminals.once.test.ts:96`, `:121`; `sessions/split-view.panes.test.ts:105` |

**`14e-felder-per-tastatur.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14e-a „Nachbarfeld in jede Richtung mit Ansage …; das Kürzel schließt das aktive Feld“ | 14e:42 | 1 | J5, Schritte 7 und 10; alle Richtungen: `components/frame/LayoutArea.test.ts:95`, `stores/view.neighbour.test.ts:21` |
| 14e-b „das neu aktive Feld wird ins Bild gerollt, wenn der Hauptbereich rollt“ | 14e:67 | 2 neu | `components/frame/LayoutArea.test.ts`, describe „das aktive Feld kommt ins Bild …“ |
| 14e-c „sperrt ein Dateifeld im Menü und entsperrt es mit dem Schloss“ | 14e:99 | 3 | `components/frame/EmptyPane.test.ts:83`; `stores/terminals.explorer.test.ts:26` |
| 14e-d „Esc schließt nie ein Feld: vergrößert stellt es die Anordnung wieder her, dann … ins Raster“ | 14e:122 | | |
| · Esc stellt wieder her, drei Felder bleiben | | 1 | J5, Schritt 9 |
| · zweites Esc ins Raster ohne Rückfrage | | 3 | `components/preview/FilePreview.maximized.test.ts:13`; `stores/view.navigate.test.ts:76` |

**`14f-zurueck-und-vor.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 14f-a „Teilen, Öffnen und Schließen ergeben je einen Eintrag; Zurück stellt drei Schritte … wieder her …“ | 14f:76 | | |
| · Zurück hebt Vergrößern auf, Vor, `layouts.json` | | 1 | UC 5 J8 „Zurück und Vor stellen Anordnungen her, ohne Ungespeichertes zu verlieren“ |
| · Aktivieren und Teiler zählen nicht, gleiche Anteile | | 3 | `frame/view-history.test.ts:151`, `:166`; `stores/view.test.ts:153` |
| 14f-b „verliert beim Zurück und Vor keine Änderungen …, erst ✕ am Feld fragt“ | 14f:155 | 1 | J8, Schritte 3, 6 bis 8 und 11 |
| 14f-c „eine Datei, die es nicht mehr gibt, fällt beim Wiederherstellen weg …“ | 14f:213 | 1 | UC 5 J9 „Eine gelöschte Datei fällt beim Zurück weg, ihr Nachbar bekommt den Platz“ |
| 14f-d „rollt der Hauptbereich, ist das aktive Feld nach dem Wiederherstellen im Bild“ | 14f:248 | 2 neu | `components/frame/LayoutArea.test.ts`, Fall „auch nach Zurück oder Vor …“ |

**`16-popup-ziehen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 16-a „graut die offene Session aus und lässt sie nicht ziehen“ | 16:114 | 3 | `components/sessions/SessionPicker.test.ts:236`; J3 Schritt 2 |
| 16-b „teilt zwei Sessions; der Session-Baum zeigt eine davon in der Detailansicht“ | 16:127 | | |
| · Karte an den Rand, Tastatur ins neue Feld, ✕, die andere Session bleibt angehängt | | 1 | UC 2 J3 „Die zweite Session läuft im Feld daneben und bekommt die Tastatur“ |
| · Detailansicht aus dem Baum, beide ausgegraut | | 3 | `components/frame/EnvironmentView.drawer.test.ts:221`; `components/sessions/SessionPicker.test.ts:236` |
| 16-c „teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht“ | 16:197 | 3 | `stores/terminals.sessions.test.ts:154`; „Workspace öffnen“: J1 Schritt 9 |
| 16-d „wählt im Popup eine Seite des Feldes, aus dem es kam, auch unten“ | 16:234 | 3 | `components/sessions/SessionPicker.test.ts:164`, `:178`; unten als Weg: J4 Schritt 7 |

**`29-daneben-neu.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 29-a „„Daneben“ öffnet ein bestehendes Terminal, ohne einen zweiten Prozess zu starten“ | 29:20 | 1 | UC 2 J4 „Ein Terminal daneben läuft ohne zweiten Prozess, ein neues kommt darunter“, Schritte 1 bis 6 |
| 29-b „„Neues Terminal“ aus „Daneben“: mit Pfeiltaste unter das Feld, gezogen an den linken Rand“ | 29:44 | | |
| · Karten vorn, ↓ legt die neue Shell darunter | | 1 | J4, Schritte 4, 7 und 8 |
| · Karte an den Rand gezogen | | 3 | `stores/drag.new.test.ts:139`; `components/sessions/SessionPicker.test.ts:164` |

**`31-workspace-ansichten.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 31-a „Vorlage legt Plätze an, nimmt Inhalte auf und wächst ohne Feldgrenze“ | 31:151 | | |
| · Vorlage anlegen, drei leere Plätze, Datei und Shell | | 1 | UC 6 J10, Schritte 1 bis 4 |
| · volle Vorlage wächst, „Leer öffnen“ mit „Entwurf ersetzen“, neue Session im Feld | | 3 | `stores/workspace-presets.test.ts:45`; `components/frame/WorkspaceSwitcher.test.ts:88`, `:121`; `components/frame/EmptyPane.test.ts:63` |
| 31-b „Zwei Namen, eigene Teiler und Fokus, dieselbe Shell und eine unabhängige Arbeitsanordnung“ | 31:203 | 1 | UC 6 J10 „Zwei Ansichten stellen Felder, Teiler und aktives Feld wieder her, mit derselben Shell“ und J11 „Eine Ansicht übersteht den Neustart, ihr Terminal steht als Lücke da“ |
| 31-c „Abbruch beim zweiten Dateientwurf bewahrt auch den ersten“ | 31:248 | 3 | `stores/view.navigate.test.ts:192`; `stores/editing.test.ts:124` |
| 31-d „Feldmenü, Ziel und gleichmäßige Verteilung sind per Tastatur erreichbar“ | 31:274 | 3 | `components/frame/PaneMenu.test.ts:20`, `:40`, `:55` |

Die Bilder der Abnahme (`MINIMAP_WORKSPACE_LAYOUT_SHOTS`, Hilfe `shot` in 31) fallen weg; README-Bilder machten die Dateien keine.

**Übergeben von anderen Tickets**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 30-c „am Rand des Feldes öffnet eine Datei daneben, die Shell bekommt nichts“ (von 42) | 30:35 | 1 | UC 1 J2 „README.md öffnet sich am Rand einer Shell daneben, die Shell bekommt nichts“ |
| 22b-g „ändert die Breite der Seitenleiste mit Maus und Tastatur; Breite und Reiter … bleiben über einen Neustart“ (von 44) | 22b:134 | | |
| · Maus, Neustart, Reiter | | 1 | UC 4 J7, Schritte 4 und 8 |
| · Pfeil und Enter | | 3 | `frame/sidebar-width.test.ts:18`, `:38`; `stores/sidebar.test.ts:42`, `:149` |

Gelöscht: die neun eigenen Dateien und `30-ziehen-in-shell.e2e.mjs` ganz, aus `22b-session-baum-menue.e2e.mjs` nur 22b-g (der Kopfkommentar nennt den Rest). Mit ihnen fallen `tests/e2e/support/workspace-fields.mjs` (nur 14 bis 14f nutzten es) und in `tests/e2e/support/session-tree.mjs` die Exporte `settingsFile`, `aside` und `separator` (nur 22b-g nutzte sie). `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `run.mjs` bleiben unverändert.

**Neue Tests der Kategorie 2** (je einmal rot mit zurückgenommener Wirkung, dann grün):

- `components/sessions/SessionTree.link.test.ts`, „trägt „im Feld“ im Namen der Zeile und bleibt ziehbar …“: rot ohne `sidebar.canDock(…)` in `draggableRow` (`composables/use-session-tree-drag.ts`).
- `components/frame/LayoutArea.test.ts`, „ein per Kürzel aktiv gewordenes und ein neu geteiltes Feld rollen „nearest“ ins Bild“ und „auch nach Zurück oder Vor …“: rot ohne `scrollIntoView` im `watch` von `LayoutArea.vue`.

**Entscheidungen beim Schneiden**

- „Fenster schließen fragt bei ungespeicherter Datei“ bleibt als Schritt in J6 (Job 06): Es geht um Ungespeichertes, das hinter dem Raster in seinem Feld bleibt; Beenden der App (Job 12) prüfen die Unit-Tests darunter.
- Leseansicht daneben (16-c), Sperren (14e-c), Canvas (14d-b) und die Varianten des Verschiebens gehören nach unten: Sie überqueren keine andere Grenze als die Journeys.

### Rot sehen (14. Dezember 2026)

Je Journey eine andere Wirkung zurückgenommen, gebaut, mit `MINIMAP_E2E_GREP` gelaufen, danach `git checkout -- src` (`git status src` sauber) und neu gebaut. Erster Lauf alle elf mit elf Rücknahmen zugleich (9 rot); J8 und J10 blieben grün und bekamen im zweiten Lauf eine Rücknahme, die ihre Wirkung trifft.

| Journey | zurückgenommen (`src/renderer/src/`) | scheitert an |
| --- | --- | --- |
| J1 README.md steht neben der Session … | `components/frame/SplitDivider.vue`: ohne `@mousedown.prevent` | Schritt 6 „Teiler nach links ziehen“: das Terminal hat nicht mehr den Fokus |
| J2 README.md öffnet sich am Rand einer Shell … | `components/frame/LayoutPane.vue`: keine `PaneDropZones` über einer Shell | Schritt 2: keine Vorschau „Rechts öffnen“ am Rand der Shell |
| J3 Die zweite Session läuft im Feld daneben … | `components/sessions/SessionPicker.vue`: `dragStart` ohne `startSessionDrag` | Schritt 3: keine Vorschau „Rechts öffnen“ beim Ziehen der Karte |
| J4 Ein Terminal daneben läuft ohne zweiten Prozess … | `SessionPicker.vue` `choose`: eine gewählte Shell kommt nicht an die Seite | Schritt 5 „Die Shell wählen, „Rechts öffnen““: kein Shell-Feld aktiv |
| J5 Drei Felder entstehen über das Menü … | `frame/edge-drop.ts` `moveToEdge`: Ziel ist das gezogene Feld selbst | Schritt 5: keine Vorschau „Unten öffnen“ am Rand von zweite-notiz.md |
| J6 Felder, Teiler und Ungespeichertes stehen nach dem Raster … | `stores/editing.ts`: `onLeaveRequested` antwortet ohne `confirmWindowLeave` | Schritt 8: das Fenster schließt ohne Frage nach „ungespeicherte Änderungen“ |
| J7 Anordnung, Breite und Reiter der Seitenleiste … | `stores/sidebar.ts`: Breite nicht mit `settings.set` gemerkt | Schritt 4: `settings.json` bekommt die neue Breite nicht |
| J8 Zurück und Vor stellen Anordnungen her … | `frame/main-view.ts` `restore`: der Schritt in die Detailansicht behält die Anordnung nicht | Schritt 7: Frage „„notiz.txt“ hat ungespeicherte Änderungen.“, keine Detailansicht |
| J9 Eine gelöschte Datei fällt beim Zurück weg … | `composables/use-view-history.ts`: `missing` nicht an `resolveToday` | Schritt 5 „„Zurück““: `weg.md` steht noch als Feld neben `README.md` |
| J10 Zwei Ansichten stellen Felder, Teiler und aktives Feld … | `stores/workspace-library.ts`: kein `capture()` beim Wechsel und im `watch` der Anordnung | Schritt 9 „Review kompakt wählen“: das dritte Feld ist leer, zweite-notiz.md fehlt |
| J11 Eine Ansicht übersteht den Neustart … | `components/frame/EmptyPane.vue`: ohne `unavailableTerminal` | Schritt 6: kein „Gespeichertes Terminal nicht verfügbar“ |

Rücknahmen, die J8 und J10 nicht trafen (erster Lauf): `maximized: undefined` in `restore` (der Eintrag vor „Vergrößern“ war nie vergrößert) und nur `capture()` beim Wechsel (der `watch` speichert die Ansicht schon bei jeder Änderung).

### E2E-Läufe (14. Dezember 2026, Stufe fake, über die Sperre)

| Lauf | Auswahl | bestanden / übersprungen / gescheitert | Dauer |
| --- | --- | --- | --- |
| 1 | UC 1 | 2 / 0 / 0 | 21,4 s |
| 2 | alle elf | 6 / 0 / 5 (Reitername „Work“, Zeile per `find` statt `findAll`, BOM in zurueck-und-vor) | 3,1 min |
| 3 | alle elf | 10 / 0 / 1 (Editor im Feld: Markdown zeigt die Vorschau) | 1,7 min |
| 4 bis 6 | UC 6 | 1 / 0 / 1 je Lauf (Teiler der sichtbaren Anordnung, Treffer der Dateisuche) | 0,9 bis 1,3 min |
| 7 | alle elf | 11 / 0 / 0 | 1,4 min |
| rot 1 | alle elf, elf Rücknahmen | 2 / 0 / 9 | 3,8 min |
| rot 2 | J8 und J10, zwei Rücknahmen | 0 / 0 / 2 | 32 s in den Fällen (18,1 s und 14,1 s; ohne Gesamtzeit im Bericht) |

Zahlen für `minimumPassed` (`run.mjs` unverändert): 11 Journeys neu, 45 alte Fälle entfernt (43 eigene, 30-c, 22b-g).

Im Lauf stehen Zeilen `[main:error] Session anhängen: Error: Keine kurze ID für …`: Sie kommen aus dem Anhängen der Beispiel-Sessions im Fake und lassen keinen Schritt scheitern.

**Offen für 54 (Liste der Spec-Namen):** `tests/unit/scripts/e2e-affected.test.ts` ist schon auf der Basis `3bd73e9b8` rot (zwei Fälle: Bereich `workflow` nennt 04b und 04c nicht mehr; neun Anfänge in `AREAS` ohne Spec-Datei: `12-`, `19-`, `07-`, `17-`, `20-`, `21-`, `04b`, `04c`, `15-`). 211 fügt zehn hinzu: `14-`, `14b` bis `14f`, `16-`, `29-`, `30-`, `31-workspace` (`scripts/lib/e2e-affected.mjs`, Bereiche `FRAME`, `PREVIEW`, `EXPLORER`, `TERMINAL` und `stores/workspace`). Ebenso nennt `KERN` in `scripts/lib/e2e-plan.mjs` `14b`; `--kern` läuft weiter, wählt dafür aber keine Datei mehr. `tests/e2e/timings.json` nennt die gelöschten Dateien noch (das Werkzeug lässt sie beim nächsten `--write` fallen). Wie bei den Jobs vor 211 (deren neun Anfänge stehen noch) hier nicht geändert, weil 210 und 214 dieselben Listen zugleich berühren; `jobs/` kennt die Zuordnung ohnehin nicht (Kommentar in 41).

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits f4ae9d37d bis 550bb7068. Gezielt 11/11 grün, je Journey rot gesehen. Journeys +11, alte Fälle -45 (inkl. 30-c und 22b-g). AREAS in scripts/lib/e2e-affected.mjs, KERN in e2e-plan.mjs (14b) und timings.json nennen gelöschte Dateien; geht an 54.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
