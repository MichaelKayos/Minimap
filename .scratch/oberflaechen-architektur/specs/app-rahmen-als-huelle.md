# App-Rahmen als reine Hülle

Stand 24.12.2026 · Profil: komplex · Pull Request: `pr-feature-app-rahmen-als-huelle-6344940` · Prüfungen: [erste](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24.md), [zweite](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24-2.md), beide vom 24.12.2026

Der Plan beschreibt ein Zielbild und seine Stufen. Der Abschnitt „Entwurf“ ist ein Vorschlag für G5, kein beschlossener Vertrag.

## Problem

Wer eine neue Ansicht baut oder einen Bereich der Oberfläche ändert, muss den Rahmen ändern. Der Rahmen ist keine Hülle, er kennt seine Fachbereiche. Gemessen auf `main` (`72fe200df`):

- `components/frame/*.vue` enthält 46 Importe von 42 verschiedenen Komponenten anderer Bereiche in 18 Dateien, gleich oder nachgeladen (Sessions 18, Terminal 5, Board 3, Arbeitsstände 3, je 2 aus Workflows, Einstellungen, Projektkarte, Vorschau und Agentenzugriff, je 1 aus Start, Einrichtung, Import, Erweiterungen, Explorer, Dialoge und Kosten; ohne `ui/`) und 37 verschiedene Stores. Quelle: `grep` über `from` und `import()` in `components/frame/*.vue`. Dazu kommen 9 Importe der reinen Module unter `frame/` in Sessions (6), Terminal, Suche und Explorer.
- Nicht in diesen Zahlen (nachgezählt nach der Prüfung vom 24.12.2026): `App.vue` importiert 8 Komponenten aus Sessions, Dialogen, Start, Einrichtung, Suche und Whiteboard und 9 Stores. `components/frame/*.vue` importiert 23 Mal reine Module anderer Bereiche (Sessions 11, Explorer 5, Terminal 4, je 1 aus Workflows, Einstellungen und Suche) und 41 verschiedene Composables. In `components/frame/` und `frame/` liegen außerdem Dateien, die dem Namen nach einem Fachbereich gehören, etwa `SidebarFeatureList.vue`, `SidebarWorkflowList.vue`, `ProviderQuota.vue` und `frame/studio-layout.ts`.
- Drei Komponenten des Rahmens verdrahten Fachbereiche von Hand:
  - `components/frame/SidePanel.vue`: `FileExplorer`, `SessionTree`, `SettingsNavigation`, `WorkContextsPanel`, `ProjectMapPanel`.
  - `components/frame/MainPages.vue`: Board, Workflows, Kosten, Archiv, Beendete, Einstellungen, Importe, Projektkarte, Arbeitsstand, Prüfansicht.
  - `components/frame/LayoutPane.vue`: `FilePreview`, `PaneTerminal`, `ShellPane`, `ReadingView`, `NativeChat`, `RunMonitor`, `WorktreeDiffPane`.
- Die Kernbereiche umgehen die Plugin-API. `CORE_RIBBON_AREAS` (`src/shared/core-ribbon-areas.ts`) nennt sechs feste Bereiche, `simplePages` und `PageKind` (`frame/pages.ts`) feste Seiten, `Content` (`frame/layout.ts`) eine geschlossene Menge von neun Feldinhalten. Die 14 Kern-Erweiterungen (`src/shared/plugins/index.ts`) melden dieselben Dinge als Daten an.
- Ein Renderer-Teil hat 28 Arten von Beiträgen (`RendererPlugin` in `plugins/define.ts`, mit Seiten und Fähigkeiten, ohne das Feld `plugin`; nachgezählt am 25.12.2026 auf `a8a312c26`; auf `72fe200df` waren es 25, davon 11 nach Maß), 14 davon nach Maß einer Funktion: `nativeChat`, `terminalSession`, `studioOffer`, `studioFrame`, `studioProposals`, `stdioSettings`, `ticketHints`, `featureHints`, `sessionOverviewItems`, `overviewButtons`, `openQuestion`, dazu aus `main` `autopilotTemplates`, `autopilotStack` (#333) und `boardEditor` (#79). `PluginPaneKind` (`frame/plugin-slots.ts`) ist eine geschlossene Menge mit Namen aus Git, Inbox und Studio, und die Datei importiert Typen des Studios. Jeder neue Einhängepunkt ändert die Host-API.
- Ersetzen gibt es nur an drei Stellen: „die erste gewinnt“ bei Fähigkeiten und bei acht Behältern für genau einen Anbieter (`openQuestion`, `nativeChat`, `terminalSession`, `studioOffer`, `studioFrame`, `studioProposals`, dazu seit #333 und #79 `autopilotStack` und `boardEditor`), `pageAside` für die eigene Seite, `paneKinds` je Dateiendung. Einen eingebauten Bereich kann keine Erweiterung ersetzen.
- Der Druck hat sich verlagert (dritte Prüfung, nachgezählt auf `72fe200df`, ohne Merges): An den vier Dateien, die Bereiche von Hand verdrahten, gab es vom 10. bis 16.12.2026 60 Commits, vom 17. bis 23.12. noch 26. An der Host-API (`plugins/define.ts`, `frame/plugin-slots.ts`) stieg die Zahl von 0 auf 38, zum Teil ihr Erstbau. Der Umbau nimmt Druck von beiden, wo ein Bereich keinen eigenen Einhängepunkt braucht; ein neuer Einhängepunkt ändert die Host-API auch danach.
- Die vier Dateien, die Bereiche von Hand verdrahten, änderten sich laufend: in den 14 Tagen bis zum 24.12.2026 `SidePanel.vue` 36, `frame/pages.ts` 23, `LayoutPane.vue` 22 und `MainPages.vue` 21 Commits (`git log --since='14 days ago' --no-merges`). Das Review „Soll und Ist“ vom 23.12.2026 (`docs/review/architektur-soll-ist-2026-12-23.md` auf dem Branch `feature/architektur-soll-ist`, noch nicht in `main`) nennt `EnvironmentView.vue` mit 88 Commits als meistgeänderte Datei der Oberfläche; sie hält aber nur 3 der 46 Importe. Dasselbe Review führt `stores/view.ts` als Druckstelle (Hotzone 10); den Rahmen als Hülle behandelt es nicht.

Alle Zahlen oben gelten für `components/frame/` und `frame/`. Mit der Grenze aus Entscheidung 9 zählen auch `start/`, `setup/`, `dialogs/` und `ui/` zum Rahmen. Dann fallen 3 der 46 Importe weg (sie zeigen in diese Ordner), und es kommen 18 dazu: `dialogs/` importiert 15 Komponenten anderer Bereiche (Sessions 6, Suche 3, Board 2, je 1 aus Autopilot, Kosten, Erweiterungen und Terminal), `setup/` 3 (Board 2, Sessions 1), `start/` und `ui/` keine. Von den 8 Importen in `App.vue` bleiben 3 (`BackgroundStatus`, `AppSearch`, `WhiteboardHost`). Stores, Composables und reine Module dieser Ordner sind noch nicht gezählt.

Was schon trägt und bleibt: Anzeige und Logik sind getrennt und geprüft (reine Module, Regel für Composables, höchstens 150 Zeilen Skript, `componentApi`). Die Schnittstelle zum Hauptprozess ist ein Vertrag aus Schemas mit einem Zugang (`app/api.ts`). Ereignisse kommen über `follow` und den Katalog. Erweiterungen sind Daten, bevor ihr Code läuft (Q17).

## Hypothese

Wir glauben, dass ein Rahmen, der nur Regionen und Register kennt, zusammen mit Kernbereichen, die sich wie Erweiterungen anmelden, dazu führt, dass eine neue Ansicht, ein neuer Bereich oder eine ersetzte Ansicht ohne Änderung am Rahmen und an der Host-API entsteht. Die Aussage gilt je Art von Beitrag ab der Stufe, die ihre Region aus dem Register füllt (Entscheidungen 21 und 48):

| Art von Beitrag | Gilt ab dem Ende von |
| --- | --- |
| Feld und gewählter Inhalt der rechten Leiste | Stufe 3 (kommt zuerst, Entscheidung 96) |
| Seite, Liste der linken Leiste, Ribbon-Bereich | Stufe 2 |
| Statusleiste, Dialoge und Hinweise | Stufe 4 |
| Titelzeile, Stapel des Fensters, `windowParts` | nie: feste Plätze nur für den Kern; Neues braucht eine Entscheidung |
| Neue Fähigkeit (ein neuer Name im Katalog) | nie: Sie bleibt eine Änderung der Host-API |

Die Hypothese gilt also für Bereiche ohne eigenen Einhängepunkt. Braucht ein Bereich einen, den andere lesen sollen, ändert er den Katalog der Fähigkeiten und damit die Host-API.

Widerlegt ist sie, wenn der Umzug der ersten Kernbereiche neue Behälter nach Maß im Rahmen braucht, oder wenn sich Fokus, Verlauf, Tabs und die Lebensdauer einer Ansicht nicht über einen Ansichts-Vertrag führen lassen. Explorer und Kosten allein prüfen das nicht: Sie haben keinen Zustand, der einen Wechsel überstehen muss. Der harte Fall ist die Lebensdauer. Ein Terminal bleibt montiert und wird zwischen Kachel, Feld und rechter Leiste umgehängt (`EnvironmentTerminals.vue`, `tileSlots`, `paneStages`); Board und Anordnung bleiben hinter einer Seite montiert (`hidden`, `MainPages.vue`). Darum gehört eine Ansicht mit Zustand in das erste Inkrement.

Die Probe ist festgelegt (Entscheidungen 10 und 37): das Terminal über Kachel, Feld und rechte Leiste, als Versuch zum Wegwerfen in Stufe 1, bevor die Host-API einfriert. Bestanden ist sie, wenn dabei `EnvironmentTerminals.vue` und die vier Bühnen-Props aus `EnvironmentView.vue` (`tileSlots`, `shellSlots`, `paneStages`, `sidebarStage`) entfallen. Braucht es dafür einen Behälter nach Maß im Rahmen, ist die Hypothese widerlegt. Eine Bühne, die der Bereich über denselben Vertrag anmeldet wie jede Ansicht und die auch ein anderer Bereich anmelden könnte, zählt nicht als solcher; braucht der Rahmen dafür eine Datei oder einen Behälter eigens für das Terminal, ist die Hypothese widerlegt (Entscheidung 12). Dazu ersetzt eine Test-Erweiterung in Stufe 2 eine eingebaute Ansicht, noch ohne Oberfläche für die Wahl.

Ergebnis (Ticket 12, Commit `0824373bb`, vom Nutzer am 25.12.2026 angenommen): bestanden. Belegt ist das Umhängen: dieselbe Instanz in Kachel, Feld und rechter Leiste, ohne `EnvironmentTerminals.vue` und ohne die vier Props. Nicht belegt sind Auswahl, Titel, Status und Startanzeige: Dafür nannten `LayoutPane.vue` und `RightSidebarContent.vue` das Terminal im Versuch noch selbst. `describe`, `candidates`, `head` und `leave` stammen aus dem Entwurf danach und werden mit den Tickets 22, 23 und 35 bis 37 zum ersten Mal erprobt.

## Ziel

| Messgröße | Heute | Ziel | Quelle |
| --- | --- | --- | --- |
| Dateien des Rahmens und der Host-API, die der Commit der Probe-Erweiterung ändert (eine Ansicht in einem Feld mit eigener Art und in der rechten Leiste, ein Ribbon-Bereich) | 10: 9 des Rahmens und 1 der Host-API, gelesen, nicht versucht (siehe „Ausgangswert“) | 0 | Diff des Commits gegen die eine Pfadliste aus A14 (Entscheidungen 11, 38 und 110) |
| Commits je Woche an den vier Verdrahtungsdateien und an der Host-API (`plugins/define.ts`, `frame/plugin-slots.ts`) | 26 und 38 (17. bis 23.12.2026) | beide niedriger, gemessen über vier Wochen nach dem Umbau (G11) | `git log --no-merges` über diese Pfade |
| Importe des Rahmens in Fachbereiche insgesamt (Komponenten, reine Module, Stores, Composables, Fachmodule aus `src/shared`) | 356 in 119 Dateien, dazu 13 Fachdateien im Ordner des Rahmens (25.12.2026, `9778abb16`). Davor, auf `943adc28c`: 365 in 122 Dateien, dazu 16 Fachdateien; 221 davon in 78 Dateien der Ordner und Dialoge, 144 in Stores und Composables der Klasse Rahmen (25.12.2026). Mit Entscheidung 79 kommen 29 Importe dazu, die vorher niemand zählte, und 11 fallen weg, weil ihr Ziel jetzt Rahmen ist | 0 | fallow, `.fallowrc.frame.jsonc`; Ausgangslisten `scripts/quality/app-frame/imports/` |
| Importe des Rahmens in Komponenten von Fachbereichen | 50 in 24 Dateien, davon 43 aus `components/frame/` (25.12.2026) | 0 | wie oben |
| Stores von Fachbereichen im Rahmen | 21 aus `components/frame/` und `App.vue`, 26 mit allen Ordnern der „Einteilung“, 60 mit den Stores und Composables der Klasse Rahmen (25.12.2026) | 0 | wie oben, nach der Zuordnung aus A13 |
| Feste Listen für Bereiche, Seiten und Feldinhalte im Rahmen | 3 (`CORE_RIBBON_AREAS`, `simplePages`/`PageKind`, `Content`) | 0 | Code |
| Importe der reinen Module unter `frame/` in Fachbereiche | 8 in reine Module, 22 in Fachmodule aus `src/shared` (25.12.2026) | 0 | wie oben |
| Beiträge nach Maß einer Funktion in der Host-API | 14 (25.12.2026, gezählt auf `a8a312c26`; auf `72fe200df` 11) | 0 | `plugins/define.ts` |
| Dateien außerhalb des Rahmens, die einen Store des Rahmens importieren (A17) | 320 Dateien mit 532 Importen (25.12.2026, gemessen auf `a8a312c26`); 498 davon stehen in den Listen, 34 sind nur gemeldet. Vergleichswert für „nur weniger“ bis zum Ende von Stufe 6: 492 Importe in 296 Dateien, `main` vor dem Umbau (`bd8fa8bdc`); am Ende von Stufe 7 sind es ohne die vier Dienste 0. Von den 40 mehr kamen 33 mit `main` herein, 7 entstanden durch die Teilung in Ticket 03 | nur weniger; keine neue Datei ab Ende der Stufe 1 | `tests/lint/importeure-der-rahmen-stores.test.ts`; Listen `scripts/quality/app-frame/store-importers/` |
| Dateien des Rahmens, die eine neue Seite ändert | 0, erreicht mit Stufe 0: Der direkte Weg über `pages.ts` und `MainPages.vue` ist gesperrt | 0 | Rezept `ansicht-im-hauptbereich.md` |

Die erste Zeile ist das Ergebnis, die übrigen sind Hilfsgrößen (Entscheidung 11).

Zeilen mit dem 25.12.2026: gemessen auf `943adc28c` mit Ticket 17. Sie ersetzen die Werte vom 24.12.2026 (46 Komponenten, 21 von 41 Stores, 9 Importe aus `frame/`). Die 46 zählten drei Importe in andere Ordner des Rahmens mit, die 9 einen (`search/app-search`). Den Stand danach nennt die letzte Zeile von `npm run quality:static`.

Die Zeile zu A17 folgt der Rechnung aus `tests/lint/rahmen-liste.ts`. Für `main` gilt dieselbe Rechnung mit der Liste der Rahmen-Stores von hier; alle 36 gibt es dort schon unter demselben Namen. `main` selbst ist seit `bd8fa8bdc` von 492 auf 506 (`50b7e5796`, 303 Dateien) und 525 Importe (`9f02c1e28`, 317 Dateien) gewachsen. Vor diesen Merges stand der Umbau bei 499 in 299 Dateien (`68afc9ecd`).

Bei Ticket 18 (`d1e1bb08a`) hatte `view` 79 Importeure statt der 142 aus der Nachzählung und der 115 aus A17: Die 142 zählten alle Dateien unter `src`, auch die des Rahmens; die 115 ließen nur `components/frame/` weg. Seitdem ist der Store geteilt (Ticket 02: `view`, `view-tabs`, `view-panes`, `view-open`, `view-frame`), und die Klassen aus A13 stehen fest. Auf `a8a312c26` importieren 120 Dateien `view`, davon 36 des Rahmens. `view` oder einen seiner Teile importieren außerhalb des Rahmens 102 Dateien, mit `view-history` 103.

Ausgangswert der ersten Zeile (Entscheidung 38), nachgezählt am 24.12.2026 auf `d092cd228` durch Lesen der Quellen, ohne Versuch im Code:

| Was die Probe anmeldet | Dateien des Rahmens | Dateien der Host-API |
| --- | --- | --- |
| Seite und Ribbon-Bereich | 0 | 1: `src/shared/core-ribbon-areas.ts` (`CORE_PLUGIN_RIBBON_AREAS`, von `ribbon-areas.test.ts` erzwungen) |
| Liste in der linken Leiste unter eigenem Bereich | 0 | wie oben |
| Feld mit eigener Art, gemerkt | 7: `frame/layout.ts` (`Content`, 9 Arten), `LayoutPane.vue`, `frame/plugin-slots.ts`, `frame/tab-bar.ts`, `MovePaneDialog.vue`, `frame/pane-showing.ts`, `frame/layout-memory.ts` | 1: `src/shared/contract/stored-layout.ts` |
| Gewählter, gemerkter Inhalt der rechten Leiste | 2: `stores/right-sidebar.ts`, `RightSidebarContent.vue` | 1: `stored-layout.ts` (dieselbe Datei) |
| Wort in der Statusleiste | 0 | 0 |
| Seite Kosten ersetzen | geht nicht: `MainPages.vue` importiert `CostsPage.vue`, `'costs'` steht fest in `frame/pages.ts`, `frame/view-history.ts`, `frame/view-reducer.ts` | kein Feld zum Ersetzen in beiden `define.ts` |
| Dieselbe Instanz in Feld und rechter Leiste | geht nur für das Terminal: `EnvironmentTerminals.vue` und Stellen in `EnvironmentView.vue`, `LayoutArea.vue`, `LayoutPane.vue`, `RightSidebarContent.vue` | kein Behälter für eine Bühne |

Die Probe aus A14 (Ribbon-Bereich, Ansicht in Feld und rechter Leiste) ändert heute also 9 Dateien des Rahmens und 1 der Host-API (`stored-layout.ts`); `core-ribbon-areas.ts` ist eine Anmeldeliste und zählt seit Entscheidung 110 nicht mehr mit; das Ersetzen der Seite Kosten kommt dazu und hat heute keinen Weg. Außerhalb beider Listen liegen `stores/page-context.ts`, `src/shared/search-icon.ts` (`RIBBON_ICONS`) und `stores/drawer.ts`; ob sie zur Pfadliste des Rahmens zählen, sagt die Liste aus A13. Gemessen nach jeder Stufe. Für den Nutzer ändert sich bis Stufe 6 nichts Sichtbares, mit einer Ausnahme: Feste Kern-Erweiterungen stehen ab Stufe 1 (Ticket 26) in der Gruppe „Immer an“ in Einstellungen › Erweiterungen (Entscheidungen 8 und 32).

## Umfang

Das kleinste Inkrement, das die Hypothese prüft, sind die Stufen 0, 1 und 3 (Entscheidungen 41 und 96): die Grenze messen und einfrieren, das Ansichtsregister mit dem Ansichts-Vertrag bauen, dabei eine Ansicht mit Zustand als Versuch zum Wegwerfen durch den Vertrag führen (das Terminal über Kachel, Feld und rechte Leiste, Entscheidung 37), dann Felder und rechte Leiste aus dem Register füllen. Dazu kommt eine Probe-Erweiterung mit einer Ansicht in Feld und rechter Leiste und eine zweite Ansicht, die ein frischer Agent allein nach Anleitung baut. Danach fällt „weiter oder parken“ an festen Schwellen (Entscheidung 99); beim Parken geht das Gebaute nach `main` (Entscheidung 100). Linke Leiste, Seiten, Explorer, Kosten und das Ersetzen (Stufe 2) folgen erst nach „weiter“. Scheitert die Probe an einem Behälter nach Maß im Rahmen, ist die Hypothese widerlegt, und der Plan geht zurück nach G2 (Entscheidung 10). Dasselbe gilt, wenn der Test aus A14 nur mit einer Änderung am Rahmen grün wird (Entscheidung 21).

Nicht enthalten:

- Nutzer-Erweiterungen aus `extension.json`. Sie hängen an Stufe 6 und bekommen einen eigenen Plan (Entscheidungen 3 und 21).
- Ein Umzug der Dateien nach `features/` (architecture/76 und ADR 0021 gelten).
- DOM-Zugriff einer Erweiterung außerhalb der Behälter des Hosts (ADR 0021 gilt).
- Änderungen am Hauptprozess, außer was `definePlugin` an Daten braucht und den offenen Schemata in `src/shared/contract/stored-layout.ts`, `src/shared/contract/stored-tabs.ts` und `src/shared/settings.ts` (`sidebarTabs`, `ribbonOrder`, `ribbonHidden`; Entscheidungen 18, 50 und 104).
- Anzeige und Wahl des Anbieters einer ersetzten Ansicht und der Tausch bei offener Arbeit. Sie haben ohne Nutzer-Erweiterungen keinen erreichbaren Fall und gehören in deren Plan (Entscheidung 33). In diesem Plan bleibt die Mechanik des Ersetzens mit ihrer Probe (A5, A14).
- Die Komponenten-Bibliothek selbst: Basis-Komponenten, ihre Konsolidierung und die Frage, ob Nuxt UI Abhängigkeit wird. Sie hat einen eigenen Plan im selben Bereich ([Komponenten-Bibliothek des Rahmens](komponenten-bibliothek.md), Entscheidungen 42 bis 44); hier steht nur die Naht (A22).
- Neue Gestaltung. Bis auf die Gruppe „Immer an“ mit den festen Kern-Erweiterungen in Einstellungen › Erweiterungen (Entscheidungen 8 und 32) ändert sich kein Bildschirm.

## Anforderungen

- **A1** · muss · Der Rahmen (`components/frame/`, `frame/`, `App.vue` und was nach Entscheidung 9 dazuzählt, siehe „Einteilung“) importiert keine Komponente, keinen Store, kein Composable und kein reines Modul eines Fachbereichs. Eine fallow-Regel prüft es; ein Verstoß lässt `npm run check` scheitern. Für Komponenten und reine Module reicht der Ordner; für Stores und Composables braucht die Regel die Zuordnung aus A13. · Quelle: Entscheidung 1, Befund „Problem“
- **A2** · muss · Die Regionen des Rahmens sind eine geschlossene Menge, und je Region steht fest, was eine Erweiterung beitragen darf: Ribbon (Bereiche), linke Leiste, Hauptbereich (Seite oder Feld) und rechte Leiste (je Ansichten), Statusleiste (Komponenten über den bestehenden Behälter `statusItems`), Titelzeile (Komponenten über einen Behälter, nur für Kern-Erweiterungen und nur für das, was dort heute steht: Remote Control, Schalter des Whiteboards, Aufmerksamkeit), Überlagerungen (Dialoge über den bestehenden Behälter, Quellen der Suche, ohne Umgebung das Whiteboard über `windowParts`), Stapel des Fensters (Komponenten über einen Behälter, nur für Kern-Erweiterungen und nur für das, was dort heute steht: die Freigabe-Anfragen und der leise Vorschlag eines Agenten). Was im Kopf eines Feldes oder der Seitenleiste zu einer Ansicht gehört, bringt die Ansicht selbst mit. Das Raster mit seinen Kacheln ist keine Region, sondern eine Ansicht der Sessions. Beschrieben in `docs/architecture.md` und im Glossar („Region“). · Quelle: Anliegen des Nutzers vom 24.12.2026 („Rahmen als reine Hülle“, nur in dieser Sitzung), Q13, Entscheidungen 19, 36, 40, 66 und 93
- **A3** · muss · Eine Ansicht ist, was in linker Leiste, Hauptbereich oder rechter Leiste steht; Statuswörter und Dialoge sind keine. Jede Ansicht hat die Typ-ID `<erweiterung>.<name>` und steht im Ansichtsregister; zwei gleiche IDs lassen den Start der zweiten Erweiterung scheitern. Eine Region zeigt eine Ansicht nur über ihre ID und ihre Angaben, nie über einen Import. Die Typ-ID ist nur der Schlüssel des Registers: Die App schreibt weiter die heutigen Namen von Seiten und Feldarten, und jede Ansicht nennt, unter welchem Namen sie gemerkt wird oder dass sie es nicht wird; ohne heutigen Namen gilt die Typ-ID. Teilen sich Ansichten einen Namen, sagt jede, welche Angaben sie zeigt. · Quelle: Entscheidungen 2, 22, 51 und 105
- **A4** · muss · Jeder Bereich, den die „Einteilung“ als Erweiterung führt, meldet Ribbon-Bereiche, Seiten, Feldinhalte, Listen der Seitenleiste und Statuswörter über `definePlugin` und `defineRendererPlugin` an. Welche Bereiche das sind, sagt allein diese Tabelle. Die festen unter ihnen tragen `switch: 'fixed'`, wie Git. · Quelle: Entscheidungen 1 und 9
- **A5** · muss · Eine Erweiterung kann eine Ansicht ersetzen, indem sie deren Typ-ID in `replaces` nennt, wenn die Ansicht sich in ihren Daten ersetzbar erklärt; die Vorgabe ist „nicht ersetzbar“. Der Ersetzer nimmt das Schema der Angaben der ersetzten Ansicht. Gesperrt ist, was sich nicht ersetzbar erklärt: Ein Test im Bereich sichert das für Session und Terminal, der Rahmen führt keine Liste; die Liste der Erweiterungen ist keine Ansicht einer Erweiterung. Die Seite Kosten erklärt sich ersetzbar. Je Typ gilt genau eine Ansicht. Gibt es mehrere Anbieter, gilt die Folge der Liste wie bei den Fähigkeiten. Anzeige und Wahl des Anbieters gehören in den Plan der Nutzer-Erweiterungen (Entscheidung 33). Prüfgegenstand ist die Probe-Erweiterung aus A14. · Quelle: Entscheidungen 2, 13, 33 und 51
- **A6** · muss · Kein sichtbarer Unterschied in allen Stufen, mit zwei Ausnahmen: der Gruppe „Immer an“ mit den festen Kern-Erweiterungen in Einstellungen › Erweiterungen (Entscheidungen 8, 32, 34 und 35) und der Anzeige „nicht verfügbar“ mit Grund (A18). Gemerkte Werte lesen sich weiter: `sidebarTabs`, `ribbonOrder`, Tabs, Anordnungen der Felder, Verlauf. Die IDs der Bereiche und Seiten bleiben. · Quelle: `src/shared/ribbon-areas.ts` („nie umbenennen“)
- **A7** · muss · Ein Beitrag „nach Maß“ ist einer, den nur bestimmte Bereiche lesen und den der Rahmen durchreicht. Er wird eine Fähigkeit im Namensraum des lesenden Bereichs (Muster `design-studio.tabs`); lesen ihn mehrere Bereiche oder der Rahmen selbst, steht sie ohne Namensraum im Katalog (`ticket-hints`, `terminal-session`, `checkout-branch`). Wer liest, sagt die Tabelle „Ziel je Art von Beitrag“; der Eintrag im Katalog der Fähigkeiten bleibt beim Kern. `frame/plugin-slots.ts` importiert keinen Typ eines Fachbereichs. Für jede Art von Beitrag aus `define.ts` nennt der Entwurf zu G5 das Ziel: Ansicht, Beitrag einer Region oder Fähigkeit. · Quelle: Review vom 18.12.2026, Punkte 3 und 4 (`.scratch/erweiterungen/spec.md`), Entscheidungen 20 und 94
- **A8** · muss · Fokus, Esc, Verlauf, Tabs und Ansagen bleiben beim Rahmen. Eine Ansicht bekommt und meldet sie über den Ansichts-Vertrag. Geprüft an der Probe-Ansicht: Fokus nach dem Zeigen, Esc, Eintrag im Verlauf, Name im Tab, Ansage. Titel und Statuswort ihres Inhalts (Text und Art) meldet die Ansicht über denselben Vertrag, der Rahmen zeichnet beides (Entscheidung 65). Lebensdauer, Rückfrage und Zugriff stehen seit dem 24.12.2026 in A15 bis A17 (Entscheidung 17). · Quelle: Q13 (`.scratch/erweiterungen/spec.md`), ADR 0049
- **A9** · muss · Das Budget des Einstiegs hält. Eine Ansicht lädt erst, wenn eine Region sie zeigt, außer sie erklärt sich in ihren Daten als gleich geladen. Das darf nur eine Kern-Erweiterung; ein Test hält die Liste, und jede neue Ausnahme braucht dort eine Zeile. Die Liste ist der heutige Stand (Entscheidung 101): Was heute sofort da ist, bleibt es. Eine geladene Ansicht erscheint in höchstens 100 ms, beim Zeigen und beim Umhängen, gemessen in der echten App als Median aus zehn Läufen (Entscheidungen 89 und 109). Für das erste Laden einer anderen Ansicht gilt keine Zeit, aber die Ladeanzeige `LoadingNotice` und der Fokus nach dem Zeigen. · Quelle: `npm run budget`, Q17, Entscheidungen 71, 89, 101 und 109
- **A10** · muss · Die Inhalte der Felder sind offen: Art und Angaben, geprüft mit dem Schema der Erweiterung, die die Art anmeldet. Was gespeichert ist und niemand mehr anmeldet, bleibt erhalten und steht als „nicht verfügbar“, nie gelöscht: ein Feld mit unbekannter Art oder ungültigen Angaben, eine unbekannte Seite in einem gemerkten Tab mit allen Angaben, der gewählte Inhalt der rechten Leiste. Ein unbekannter Bereich in `sidebarTabs`, `ribbonOrder` und `ribbonHidden` bleibt im gespeicherten Wert, zeigt keinen Knopf und kommt mit seiner Erweiterung wieder. Dafür werden die Schemata in `src/shared/contract/stored-layout.ts`, `src/shared/contract/stored-tabs.ts` und `src/shared/settings.ts` offen; der Hauptprozess speichert weiter nur. Die heutigen Arten prüft der Hauptprozess weiter streng: Ein kaputter Wert (ein Pfad aus dem Ordner hinaus, keine gültige Form, zu lang) fällt weg wie heute. Offen sind nur Arten und Bereiche, die er nicht kennt; ihre Angaben prüft er nur auf Form und Größe. „Ungültige Angaben“ meldet das Schema der Ansicht beim Zeigen. Sagt die Ansicht selbst, dass ihr Inhalt weg ist, schließt das Feld wie heute. Grenze: Eine ältere App liest einen Tab mit einer neuen Art von Inhalt nicht und kann ihn überschreiben; für heutige Inhalte geht beim Zurückgehen nichts verloren (Entscheidung 98). · Quelle: `unresolved` in `frame/layout.ts`, Entscheidungen 18, 50, 98, 104, 105, 114 und 115
- **A11** · soll · Eine Ansicht spricht eine andere nie direkt an. Sie löst einen Befehl aus oder gibt dem Rahmen einen Wunsch (`navigate`), und sie folgt Ereignissen. · Quelle: Anliegen vom 24.12.2026
- **A12** · soll · Die Rezepte `docs/howto/ansicht-im-hauptbereich.md` und `docs/howto/neue-kern-erweiterung.md` beschreiben für Seite, Feld, Ribbon-Bereich und Statuswort nur noch den Weg über die Erweiterung. · Quelle: beide Rezepte
- **A13** · muss · Eine gepflegte Liste ordnet Dateien drei Klassen zu: Rahmen, gemeinsam (etwa `use-i18n`; importiert keinen Bereich) und Bereich. Gelistet sind nur Rahmen und gemeinsam; eine Datei ohne Eintrag gilt als Bereich, und der Rahmen darf sie nicht importieren. Die Liste gilt für `stores/`, `composables/` (heute flach, 201 und 370 Einträge) und `components/dialogs/`. Das Kriterium für Stores und Composables (Entscheidung 39): Rahmen ist, was Zustand der Hülle hält (Regionen, Layout, Tabs, Navigation, Verlauf, Fokus, Tasten, Ansagen); gemeinsam ist, was mindestens zwei Bereiche nutzen und selbst keinen importiert; alles andere gehört seinem Bereich. Für Ordner unter `components/` gilt die „Einteilung“. Nachtrag (25.12.2026, Ticket 16): `stores/dialogs` ist kein Beispiel für gemeinsam; er hält Zustand der Hülle und importiert `sessions/dialog-preset`, die Liste führt ihn als Rahmen. Was dem Inhalt nach einem Bereich gehört, ist nicht gemeinsam, auch wenn mehrere es nutzen (Entscheidung 78). · Quelle: Karte, „Offene Fragen“; `.fallowrc.jsonc`; Entscheidungen 6, 20, 27, 39 und 78
- **A14** · muss · Eine Probe-Erweiterung in den Unit-Tests (Ausbau von `tests/support/ribbon-probe.ts`) meldet einen Ribbon-Bereich und eine Ansicht an, die in einem Feld mit eigener Art und als gewählter, gemerkter Inhalt in der rechten Leiste steht, und ersetzt die Seite Kosten. Feld und rechte Leiste prüft Stufe 3, die zuerst kommt, Ribbon-Bereich und Ersetzung Stufe 2. Eine zweite, vorher unbekannte Ansicht baut ein frischer Agent allein nach Anleitung (Entscheidung 99); auch ihr Diff ändert 0 Dateien der Pfadliste. Sie steht in keiner ausgelieferten Liste; der Test setzt die Listen per Mock. Der Test prüft: Ansicht und Bereich erscheinen, die Ersetzung gilt, und fällt sie aus, gilt die eingebaute Seite. Ein zweiter Test scheitert, wenn eine Datei des Rahmens oder der Host-API die ID der Probe oder eine ihrer Dateien nennt. Die Messgröße des Ziels ist der Diff des Commits, der die Probe nach den Commits der Stufe am Rahmen hinzufügt: Er ändert keine Datei des Rahmens (alle Ordner und Dateien der Zeile „Rahmen“ der „Einteilung“, die Liste aus A13) und keine der Host-API (`plugins/define.ts`, `src/shared/plugins/`, `src/shared/capabilities/`, `src/shared/ribbon-areas.ts`, `src/shared/settings.ts`, `src/shared/contract/stored-layout.ts`, `src/shared/contract/stored-tabs.ts`). Diese Liste gilt für Ausgangs- und Zielwert. Nicht dazu zählen die Anmeldelisten (`index.ts` und `contracts.ts` der Erweiterungen, `src/shared/core-ribbon-areas.ts`) und der eigene Ordner einer Erweiterung: Dort trägt sich jede neue Kern-Erweiterung ein. · Quelle: Entscheidungen 10, 11, 24, 30, 38, 41, 96, 99 und 110
- **A15** · muss · Eine Ansicht erklärt in ihren Daten, ob sie verdeckt montiert bleiben will und ob sie ohne Neuaufbau zwischen Regionen umzieht. Das ist ein Wunsch innerhalb der Obergrenze von ADR 0049, kein Recht: ADR 0049 gewinnt. Die Obergrenze gilt für das Zeichnen (höchstens der vordere Tab und der zuletzt gezeigte Workspace-Tab gezeichnet); geparkte Terminals bleiben montiert wie heute. Eine Ansicht darf andere über `ViewHost` aufnehmen (das Raster die Terminals). Es bleibt bei einem Zuhause je Inhalt: Einmalig ist der Inhalt, den der Typ benennt (etwa die Session), nicht die vollen Angaben, auch über Typen hinweg: Terminal, Chat und Leseansicht derselben Session sind ein Inhalt. Öffnen führt zum bestehenden Feld oder Tab und holt den Inhalt wie heute aus der rechten Leiste; melden sich mehrere Plätze zugleich, gilt rechte Leiste vor Feld vor Kachel. Bis zum Umzug (Ticket 48) baut nur `EnvironmentTerminals.vue` Terminals auf. Geprüft mit dem Terminal über Kachel, Feld und rechte Leiste. · Quelle: ADR 0049, Entscheidungen 12, 17, 49, 102, 105, 107 und 112
- **A16** · muss · Ein Wechsel des Tabs fragt nie; erst Schließen fragt. Für einen Bereich, der noch nicht umgezogen ist, gilt das erst mit seinem Umzug; bis dahin fragt er wie heute (Entscheidung 121). Der Bereich beantwortet die Rückfrage über den Vertrag für jeden seiner Inhalte, auch für einen, den gerade niemand zeichnet: beim Schließen, beim Ersetzen einer Seite im selben Tab, beim Schließen des Fensters und beim Beenden. Mehrere offene Dateien ergeben eine Frage. Still sichern darf ein Bereich sofort; was der Nutzer in einer Rückfrage wählt, wirkt erst, wenn alle Antworten feststehen. Ein Abbrechen hält alles an, und nichts geht verloren. Beim Fensterschluss nimmt eine neue Eingabe die Zustimmung zurück. Eine Ansicht kann „braucht dich“ melden; der Rahmen zeigt es am Tab als Wort. · Quelle: ADR 0049, `stores/leave-guards.ts`, Entscheidungen 17, 103, 113, 119 und 121
- **A17** · muss · Eine Ansicht steuert Fokus, Esc, Verlauf und Tabs nie über Stores des Rahmens. Lesen und `navigate` gehen über eine schmale API des Rahmens, nicht über den ganzen Store `view`; Stores und reine Module eines Bereichs erreichen dieselbe API ohne Props. Frei nutzbar bleiben vier gemeinsame Dienste: `environment`, `settings`, `dialogs` und `notices` (Entscheidung 97). Die Dateien außerhalb des Rahmens, die ihn heute importieren, stehen in einer Liste, die nur schrumpft (499 Importe, ohne die vier Dienste 282; am Ende von Stufe 7 leer; `plugin-slots` erst mit Stufe 6); Stufe 0 schreibt die Liste auf; scharf wird die Sperre für neue Dateien am Ende von Stufe 1, wenn die schmale API da ist. Dieselbe Prüfung gilt für jeden anderen Store, den die Liste aus A13 als Rahmen führt. · Quelle: Entscheidungen 17, 31, 53, 97, 117 und 118
- **A18** · muss · Ausfall ist eine geschlossene Menge von Gründen: Der Lader scheitert, die Ansicht wirft beim Zeichnen, die Erweiterung ist fehlgeschlagen oder abgeschaltet, abgesicherter Start, niemand meldet die Art an, die Angaben sind ungültig. „Erneut versuchen“ steht nur bei den ersten beiden. Fällt eine Ansicht aus, endet dadurch kein Prozess: Terminal und Session laufen weiter. Fällt ein Ersatz aus, zeigt die Region ohne Neustart die eingebaute Ansicht. Gibt es keine, steht dort „nicht verfügbar“ mit dem Grund als Wort, in beiden Sprachen. Die Liste der Erweiterungen nennt den Grund und läuft ohne jede Erweiterung: Fällt die Erweiterung `settings` aus, zeigt der Rahmen an ihrer Stelle „nicht verfügbar“ mit einem Weg zur Liste. Der abgesicherte Start bleibt, was er ist: Keine Nutzer-Erweiterung läuft, Kern-Erweiterungen laufen. · Quelle: Entscheidungen 15, 23, 52 und 106
- ~~**A19** · muss · Wird eine Erweiterung abgeschaltet oder ersetzt, während ihre Ansicht ungespeicherte Arbeit hält, fragt jedes betroffene Fenster (Speichern, Verwerfen, Abbrechen); ein Abbrechen bricht alles ab. Beim Tausch wird die alte Ansicht abgebaut, bevor die neue montiert wird, in allen Fenstern. Danach liegt der Fokus auf der Überschrift der neuen Ansicht, und der Rahmen sagt den Wechsel an.~~ Verschoben in den Plan der Nutzer-Erweiterungen (Entscheidung 33). Das Abschalten einer Kern-Erweiterung bleibt, wie `plugins/leaving.ts` es heute regelt. · Quelle: `plugins/leaving.ts`, Entscheidungen 14, 16 und 33
- **A20** · muss · Jede neue Art von Beitrag (`views`, `replaces`, Regionen) ist als Daten in einem Manifest ausdrückbar, auch solange nur Kern-Erweiterungen sie nutzen. Geprüft je neue Art mit einem Unit-Test: Ein Manifest-Beispiel übersetzt `manifestToPlugin` in dieselben Daten. Echte Manifeste, die sie nennen, lehnt der Host bis zum Plan der Nutzer-Erweiterungen mit Grund ab (Entscheidung 108). Keine Form im Manifest haben die drei Behälter nur für den Kern: Titelzeile, Stapel des Fensters und `windowParts` (Entscheidungen 40, 66 und 83). Fähigkeiten, die dieser Plan neu anlegt, bleiben Nutzer-Erweiterungen verschlossen, als benannte Ausnahme von Q8; die fünf bereits offenen bleiben offen (Entscheidung 88). · Quelle: ADR 0021 („dieselbe API“), Q8, Entscheidungen 21, 54, 88 und 108
- **A21** · muss · In allen Stufen wird gegenüber `main` keine `expect(`-Zeile in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E, außer für die Gruppe „Immer an“ (Entscheidungen 8 und 32). Erlaubt sind Importpfade und Mocks der Listen; ein Test, der mit seiner Datei umzieht, gilt als bestehend. Weitere Ausnahmen nennt das Ticket zeilengenau, mit Datei, Zeile und Grund (Entscheidung 95). Eine geänderte Eingabe eines bestehenden Falls zählt wie eine geänderte `expect(`-Zeile; eine Ausnahme, die erst beim Bauen auffällt, bestätigt der Nutzer, bevor die Zeile geändert wird (Entscheidung 116). Entfällt der Gegenstand eines Tests planmäßig, nennt das Ticket die Testdatei und wo derselbe Fall danach geprüft wird. Einmalig ausgenommen sind zwei Texte in `check-push.test.ts` (Entscheidung 92). Das ist die Prüfung für A6. · Quelle: Plan Erweiterungen (Testregel), Entscheidungen 21, 55, 92, 95 und 116
- **A22** · muss · Der Rahmen hält je einen Wirt für Dialoge, für Hinweise und für Fehler; eine Erweiterung baut keinen eigenen. `stores/notices.ts` kennt keine fachlichen Arten und importiert keinen Bereich. Die Herausgabe von Diensten und Basis-Komponenten über `@minimap/extension-api` regelt der Plan der Komponenten-Bibliothek (Entscheidung 63). · Quelle: Anliegen des Nutzers vom 24.12.2026 („Offene Fragen“), Entscheidungen 42 und 63

## Entwurf

Vorschlag für G5. Namen und Formen sind offen, bis der Architektur-Review sie bestätigt.

### Einteilung: Rahmen oder Erweiterung

Die Regel für Ordner (Entscheidung 9): Zum Rahmen zählt, was ohne geöffnete Umgebung läuft, dazu `frame` selbst. Alles andere meldet sich als Erweiterung an; A4 gilt für jede Zeile „Erweiterung“. Die Tabelle nennt jeden Ordner unter `components/` (37, Stand `b5010dc47`) und ist im Grilling vom 24.12.2026 bestätigt (Entscheidungen 23 und 27 bis 29).

| Einteilung | Ordner unter `components/` | Anmerkung |
| --- | --- | --- |
| Rahmen | `frame`, `ui`, `start`, `setup`, `search`, `extensions`, 10 von 50 Dateien in `dialogs` | Die Suche ist Hülle; ihre Quellen melden die Bereiche an. `extensions` ist die Liste der Erweiterungen, der Weg zurück (`ExtensionDevelopmentSection.vue` gehört der Kern-Erweiterung `extension-development`). `sessions/BackgroundStatus.vue` zählt zum Rahmen. Fachdateien in `frame` ziehen zu ihrem Bereich, etwa `SidebarFeatureList.vue`, `SidebarWorkflowList.vue`, `SidebarReviewList.vue`, `ProviderQuota.vue`, `StartingSessionPane.vue` |
| Feste Kern-Erweiterung, neu | `sessions`, `terminal`, `workflow` (Board), `workflows`, `explorer`, `environment-file` (Teil der Erweiterung `settings`, Entscheidung 34), `preview`, `work-contexts`, `settings`, `costs`, `autopilot`, `agent-access` mit `mcp-server`, `project-map`, `outside-import`, `whiteboard` (Entscheidung 35), dazu `accounts` ohne eigenen Ordner (Entscheidung 56) | „Fest“ nach dem Maßstab von Q11: Vorschau (Bearbeiten von Dateien), Arbeitsstände (hängen an Sessions), Agentenzugriff (Freigaben und Tokens). 40 Dateien in `dialogs` gehören hierher und zu Worktrees: Sessions 18, Autopilot 12, Worktrees 5, Konten 2, Terminal 1, dazu zwei Sammelwirte, die ein Wirt des Rahmens für den Behälter `dialogs` ersetzt |
| Feste Kern-Erweiterung, neu; schaltbar erst mit einem eigenen Ticket (Entscheidung 35) | `project-map`, `outside-import`, `whiteboard` | Das Whiteboard läuft auch ohne Umgebung, ist aber eine eigene Funktion. Als Überlagerung steht es in der Fensterliste (Entscheidung 83) |
| Schon Kern-Erweiterung | `agent-inbox`, `azure-devops` (seit #336), `browser` (Design-Studio), `canvas`, `diagrams`, `git-bar`, `git-review`, `github-center`, `harness-details`, `interactions`, `pull-requests`, `studio`, `studio-assistants`, `system-monitor`, `worktrees` | bleiben, wie sie sind |

### Die neuen Kern-Erweiterungen

Fünfzehn neue Kern-Erweiterungen, alle fest (Entscheidungen 34, 35 und 56). Die Kennung geht in die Typ-ID der Ansichten ein (A3). Die Namen sind ein Vorschlag, wo der Katalog heute keinen hat; sie stehen im [Clickdummy](../prototype/feste-erweiterungen/README.md).

| Kennung | Name (de / en) | Ordner unter `components/` |
| --- | --- | --- |
| `sessions` | Sessions / Sessions | `sessions` |
| `terminal` | Terminal / Terminal | `terminal` |
| `board` | Feature Backlog / Feature backlog | `workflow` |
| `workflows` | Workflows / Workflows | `workflows` |
| `explorer` | Dateien / Files | `explorer` |
| `preview` | Vorschau / Preview | `preview` |
| `work-contexts` | Arbeitsstände / Work contexts | `work-contexts` |
| `settings` | Einstellungen / Settings | `settings`, `environment-file` |
| `costs` | Kosten / Costs | `costs` |
| `autopilot` | Autopilot / Autopilot | `autopilot` |
| `agent-access` | Agentenzugriff / Agent access | `agent-access`, `mcp-server` |
| `project-map` | Projektkarte / Project map | `project-map` |
| `outside-import` | Import / Import | `outside-import` |
| `whiteboard` | Whiteboard / Whiteboard | `whiteboard` |
| `accounts` | Konten / Accounts | kein eigener Ordner: `frame/ProviderQuota.vue`, zwei Dialoge in `dialogs`, `settings/SettingsAccounts.vue`, `stores/accounts` |

Mit Git stehen 16 Zeilen in der Gruppe „Immer an“.

### Schichten

```mermaid
flowchart TD
  subgraph Rahmen["Rahmen (Hülle)"]
    Regions["Regionen: Titelzeile, Ribbon, linke Leiste, Hauptbereich, rechte Leiste, Statusleiste, Überlagerungen, Stapel des Fensters"]
    Host["ViewHost: zeigt eine Ansicht nach Typ-ID"]
    Reg["Register: Ansichten, Befehle, Beiträge je Region"]
    Nav["Navigation: View, Tabs, Felder, Verlauf, Fokus"]
  end
  subgraph Ext["Erweiterungen (fest, schaltbar, später Nutzer)"]
    Data["Daten: definePlugin (ohne Vue)"]
    Part["Renderer-Teil: Lader je Ansicht"]
    Area["Bereich: Komponenten, Composables, Stores, reine Module"]
  end
  Data --> Reg
  Part --> Reg
  Regions --> Host --> Reg
  Host -->|lädt beim Zeigen| Area
  Area -->|Befehl, navigate| Nav
  Area --> Api["app/api.ts → Vertrag → Hauptprozess"]
  Area --> Shared["src/shared: Entscheidungen"]
```

Die Richtung ist einseitig: Bereiche kennen die API des Rahmens, der Rahmen kennt keinen Bereich. Nur die Liste der Renderer-Teile (`plugins/index.ts`) importiert die Teile.

### Was Obsidian wie macht und was hier dafür steht

| Obsidian | Minimap heute | Ziel |
| --- | --- | --- |
| `Plugin.onload()` registriert imperativ | `definePlugin` als Daten, Start beim ersten Gebrauch | bleibt, gilt auch für Kernbereiche |
| `registerView(type, factory)` und Leaves in jeder Region | `pages`, `paneKinds`, `panes`, `sidebarLists`, je eigener Weg | ein Ansichtsregister, eine Ansicht nennt ihre Regionen |
| `addRibbonIcon` | `ribbonAreas`, daneben `CORE_RIBBON_AREAS` | nur `ribbonAreas` |
| `addStatusBarItem` | `statusItems`, daneben feste Einträge in `EnvironmentStatusBar.vue` | nur Beiträge |
| `addCommand` | `menuCommands`, `uiCommands`, Register in `src/shared/commands.ts` | bleibt |
| `addSettingTab` | `settingsSections`, `settingsGroup`, daneben feste Abschnitte | nur Beiträge |
| Ein Plugin ersetzt eine View durch gleichen Typ | „die erste gewinnt“ nur bei Fähigkeiten | Ersetzen je Ansichtstyp (A5); die sichtbare Wahl folgt mit den Nutzer-Erweiterungen |

### Skizze der Daten

In den Daten einer Erweiterung (ohne Vue, `src/shared/plugins/define.ts`):

```ts
definePlugin({
  id: 'explorer',
  switch: 'fixed',
  views: {
    // Typ-ID der Ansicht → wo sie stehen darf und welche Angaben sie braucht
    files: { regions: ['left'], title: (m) => m.explorer.title, stored: false }
  },
  ribbonAreas: { explorer: { title, icon: 'folder', left: 'files', overview: false } },
  // Ersetzen: die Typ-ID einer Ansicht einer anderen Erweiterung
  replaces: {}
})
```

Im Renderer-Teil steht je Ansicht der Lader; alle Felder nennt „Ansichts-Vertrag“:

```ts
defineRendererPlugin(explorerPlugin, {
  views: { files: { load: () => import('…/FileExplorer.vue') } }
})
```

Die Skizze ändert `definePlugin` und `defineRendererPlugin`. Beide gehören dem Bereich Erweiterungen; jede Änderung braucht einen Eintrag in `docs/breaking-changes.md` und den Abgleich mit erweiterungen/38 (Tabelle Behälter × Herkunft) und #289.

### Ziel je Art von Beitrag

Stand 25.12.2026, gelesen auf `52da713dd` (Ticket 13). „Leser“ ist, wer den Beitrag heute über den Store `plugin-slots` liest. Vier Ziele: **Ansicht** (steht im Register, `ViewHost` zeigt sie), **Beitrag** (der Rahmen liest ihn, je Region oder ohne Region), **Fähigkeit** (ein Bereich liest ihn, der Rahmen kennt ihn nicht) und **entfällt**. Ein Name trägt den Namensraum eines Bereichs nur, wenn allein dieser ihn liest (Regel in `src/shared/capabilities/names.ts`).

| Nr. | Art | Leser heute | Ziel | Ticket |
| --- | --- | --- | --- | --- |
| 1 | `pages` | Rahmen (`MainPages.vue`) | Ansicht, Region `main` | 21, 27 |
| 2 | `pageAside` | Rahmen (`RightSidebarContent.vue`) | Ansicht, Region `right`; die Seite nennt sie in `aside`, bis Ticket 27 übersetzt das Register `pageAside` je Seite | 36 |
| 3 | `followers` | Rahmen (`use-environment-followers`) | Beitrag ohne Region: läuft mit, solange die Umgebung steht | 61 |
| 4 | `searchSources` | Rahmen (`use-environment-search-sources`) | Beitrag zur Suche (Überlagerungen) | 42 |
| 5 | `statusItems` | Rahmen (`EnvironmentStatusBar.vue`) | Beitrag zur Statusleiste | 40 |
| 6 | `stdioSettings` | Einstellungen | Fähigkeit `settings.stdio`, viele | 79 |
| 7 | `sidebarLists` | Rahmen (`SidePanel.vue`) | Ansicht, Region `left` | 28 |
| 8 | `ribbonCount` | Rahmen (Ribbon, Titelzeile) | Beitrag zum Ribbon, wie heute | 28 |
| 9 | `sessionOverviewItems` | Sessions | Fähigkeit `sessions.overview`, viele, Teil `hints` | 80 |
| 10 | `overviewButtons` | Sessions | dieselbe Fähigkeit, Teil `buttons` | 80 |
| 11 | `openQuestion` | Autopilot | entfällt: Operation `inbox.question.show` (Entscheidung 76) | erweiterungen/86 |
| 12 | `paneKinds` | Rahmen (`use-pane-kind-view`) | Ansicht, Region `pane`, mit Endungen in `files`; stellt sie die Datei nicht dar, zeigt das Feld `preview.file` mit ihrem Hinweis | 35 |
| 13 | `dialogs` | Rahmen (`EnvironmentQuestions.vue`) | Beitrag zu den Überlagerungen | 43 |
| 14 | `ticketHints` | Board und Vorschau (`TicketCopyPreview.vue`) | Fähigkeit `ticket-hints`, viele; ohne Namensraum, weil zwei Bereiche lesen | 81 |
| 15 | `featureHints` | Board | Fähigkeit `board.feature-hints`, viele | 81 |
| 16 | `capabilities` | Store `capabilities` | bleibt: der Weg der Fähigkeiten selbst | – |
| 17 | `nativeChat` | Sessions | Fähigkeit `sessions.native-chat`, einer | 80 |
| 18 | `terminalSession` | Sessions (Kopf) und Terminal (Verweis öffnen) | Fähigkeit `terminal-session`, einer; ohne Namensraum | 80 |
| 19 | `studioOffer` | Design-Studio | Fähigkeit `design-studio.offer`, einer | 82 |
| 20 | `rightBars` | Rahmen (`RightSidebarContent.vue`) | Ansicht, Region `right`, vorübergehend gezeigt (siehe „Rechte Leiste“) | 36 |
| 21 | `panes` | gemischt | aufgeteilt, siehe unten | 35, 62, 79 bis 82 |
| 22 | `studioFrame` | Rahmen (`stores/right-sidebar.ts`), Interaktionen, Studio | Fähigkeit, einer (Entscheidung 76). Der Rahmen soll sie nicht lesen: Was die Leiste im Studio zeigt, meldet das Studio als Wunsch (`showRight`) | erweiterungen/86, 36 |
| 23 | `studioProposals` | Design-Studio | Fähigkeit `design-studio.proposals`, einer | 82 |
| 24 | `settingsSections` | Rahmen (Liste der Erweiterungen) | Beitrag zur Liste der Erweiterungen, wie heute | – |
| 25 | `settingsGroup` | Einstellungen | Fähigkeit `settings.groups`, viele | 79 |

`panes` ist kein einzelner Beitrag, sondern zehn feste Namen (`PluginPaneKind`, `src/renderer/src/frame/plugin-slots.ts:88`):

| Name | Leser | Ziel |
| --- | --- | --- |
| `gitDiff`, `gitRemote`, `worktreeReview` | Rahmen (`LayoutPane.vue`) | Ansichten der Erweiterung `git`, Region `pane` |
| `ticketChanges` | Board | Fähigkeit `board.ticket-changes`, einer |
| `productStudio` | Projektkarte | Fähigkeit `project-map.studio`, einer |
| `devBrowserEntry` | Interaktionen und Sessions | Fähigkeit `dev-browser-entry`, einer; ohne Namensraum |
| `devVersionOffer` | Design-Studio, das ihn auch anbietet | entfällt: eigener Import |
| `worktreeGroup` | Arbeitsstände | Fähigkeit `work-contexts.worktree-group`, einer |
| `inboxSettings`, `inboxExchange` | Einstellungen | Teile der Fähigkeit `settings.groups` |

#369 bringt zwei weitere Arten nach Maß mit, beide liest nur `workflows` (`AutopilotList.vue`): `autopilotTemplates` und `autopilotStack` werden die Fähigkeit `workflows.autopilots`, viele, mit den Teilen `templates` und `stack` (Ticket 62). #79 bringt eine dritte: `boardEditor` bietet nur die Canvas an, und nur das Whiteboard liest sie (`WhiteboardHost.vue`, `use-whiteboard-to-editor.ts`). Nach derselben Regel wird sie die Fähigkeit `whiteboard.board-editor`, einer (Ticket 62); von der Sitzung ergänzt, noch nicht einzeln bestätigt.

Was nur Daten sind (`ribbonAreas`, `menuCommands`, `uiCommands`, `settings`, `events`, `intercepts`, `uses`, `contract` in `src/shared/plugins/define.ts`), bleibt. Neu kommen dort `views` und `replaces` dazu.

Warum Fähigkeiten reichen: Die Regel „viele“ gibt es schon (`capabilities.all`, `src/renderer/src/stores/capabilities.ts:31`), und Komponenten als Teile auch (`design-studio.tabs`, `src/shared/capabilities/design-studio-tabs.ts:45`). Kein neuer Mechanismus ist nötig. Nutzer-Erweiterungen verlieren nichts: Aus dieser Tabelle nutzen sie heute 7, 8, 12 und 24, dazu Seiten, Befehle, ein Statuswort und die fünf offenen Fähigkeiten (`src/renderer/src/extensions/user-slots.ts:113` bis `:141`), und keine davon wird Fähigkeit.

### Ansichts-Vertrag

Drei Teile: Daten ohne Vue, der Renderer-Teil und das, was eine gezeigte Ansicht bekommt und meldet. Er folgt dem Befund aus Ticket 12.

```ts
// src/shared/plugins/define.ts: Daten, ohne Vue. Typ-ID ist `<erweiterung>.<name>` (A3).
interface ViewSpec {
  regions: readonly ('left' | 'main' | 'pane' | 'right')[]
  title: (m: Messages) => string // Name der Art, etwa im Menü
  stored: boolean // wird sie gemerkt? Ohne Vorgabe, jede Ansicht sagt es ausdrücklich (Entscheidung 105)
  name?: string // ihr heutiger Name in Anordnung und Speicher, etwa `session`; sonst die Typ-ID
  params?: v.GenericSchema // im Manifest eine Feldliste wie `settings` (A20)
  identity?: { of: string; param: string } // einmaliger Inhalt über Typen hinweg, etwa { of: 'session', param: 'id' } (A15)
  keep?: 'shown' | 'mounted' // Wunsch innerhalb von ADR 0049; Vorgabe 'shown'
  moves?: true // zieht ohne Neuaufbau um; braucht `keep: 'mounted'` und `kept`
  files?: readonly `.${string}`[] // Endungen, deren Datei sie zeigt (früher `paneKinds`)
  aside?: string // Typ-ID ihrer rechten Leiste (früher `pageAside`)
  sidebars?: { foldLeftBelow?: number; rightWidth?: number } // nur `main` (früher `studio-layout`)
  replaceable?: true // Vorgabe: nicht ersetzbar (A5)
  eager?: true // nur Kern-Erweiterungen, ein Test hält die Liste (A9)
}
interface PluginData {
  views?: Record<string, ViewSpec>
  replaces?: Record<string, string> // fremde Typ-ID → eigene Ansicht (A5)
}

// src/renderer/src/plugins/define.ts: je Ansicht. Liest Stores, keine Composables.
interface ViewPart<P> {
  load: () => Promise<{ default: object }>
  describe?: (params: P) => ViewFacts // gilt auch für Inhalte, die niemand zeichnet
  kept?: () => readonly { params: P; build?: number }[] // was lebt; ein anderes `build` baut neu
  candidates?: (region: Region) => readonly P[] // was sich hier zeigen ließe
  takes?: (params: P) => boolean // nur, wenn sich Ansichten einen gemerkten Namen teilen
  unsaved?: (params: P) => boolean // hält dieser Inhalt Ungespeichertes? Fragt nichts
  leave?: (contents: readonly P[], why: LeaveReason, hold: LeaveHold) => Promise<LeaveDecision[] | 'stay'> // eine Frage für alle (A16)
  resolve?: (params: P, region: Region) => P | 'gone' | 'pending' // gilt ein gemerkter oder gezeigter Inhalt noch? (Entscheidung 114)
  head?: () => Promise<{ default: object }> // ihr Teil im Kopf von Feld oder Seitenleiste; bekommt dieselben Props
}
type LeaveReason =
  | { kind: 'close' } // Tab, Feld
  | { kind: 'extension-off' } // Abschalten einer Erweiterung; fragt wie heute, auch die Canvas (Entscheidung 125)
  | { kind: 'workspace' } // Wechsel des Workspace, auch über Zurück und Vor; die Canvas fragt dort heute, statt still zu sichern
  | { kind: 'window' } // Fenster schließen oder App beenden; der Renderer kann beides nicht unterscheiden
  | { kind: 'replace'; next: { view: string; params?: object } } // Seite im selben Tab ersetzt
interface LeaveDecision { // heute in `explorer/edit-guard.ts`
  save?: () => Promise<boolean>
  finish?: () => void // etwa Verwerfen; läuft erst, wenn alle Antworten feststehen
  drafts?: readonly DraftReference[] // Sicherungen, die beim Fensterschluss weg dürfen (`app.answerLeave`)
}
interface LeaveHold { // nur bei `window` von Bedeutung
  asking: () => void // eine Rückfrage steht oder stilles Sichern dauert (`app.checkingLeave`)
  revoke: () => void // neue Eingabe nach der Zustimmung: Das Fenster bleibt offen
}
interface ViewFacts {
  title: string
  status?: { word: string; kind: StatusKind } // der Rahmen zeichnet Farbe und Wort (Entscheidung 65)
  attention?: string // „braucht dich“, als Wort am Tab (A16)
  folder?: string | null // der Ordner, in dem neue Arbeit startet; `null`: Hauptordner
}

// Was `ViewHost` einer gezeigten Ansicht gibt (Props) …
interface ViewProps<P> {
  params: P
  jump?: object // die Stelle, zu der `navigate` springt, etwa eine Zeile; wird nicht gemerkt
  hidden: boolean
  place: ViewPlace | undefined // ohne Platz geparkt
  frame: FrameApi
}
interface ViewPlace {
  region: Region | 'nested'
  shell: HTMLElement
  active: boolean
  closable: boolean
  maximized: boolean
  resizing: boolean // ein Teiler bewegt sich
}
interface ViewTarget { view: string; params?: object }
interface FrameApi {
  navigate(to: ViewTarget & { at?: 'same' | 'tab' | 'beside' | 'alone' | { fill: PaneId } | { beside: PaneId | 'root'; side: Side }; activate?: false; jump?: object; quiet?: QuietSwitch; onCommit?: () => void }): Promise<boolean> // ein Eintrag im Verlauf; `root`: äußerer Rand
  openWorkspace(what: { id: string } | { layout: StoredLayout }): Promise<boolean> // ein gemerkter Workspace oder eine ganze Anordnung
  workspace(): string | undefined // der Workspace des vorderen Tabs
  back(how?: { quiet?: QuietSwitch }): Promise<boolean> // ein Schritt zurück; die Antwort sagt, ob er gelang (Entscheidung 128)
  previous(): ViewTarget | undefined // nur lesen: wohin „Zurück“ führt, etwa für die Beschriftung bei den Kosten
  close(what: ViewTarget | { pane: PaneId }): Promise<boolean> // fragt über `leave`; ein leeres Feld über seine ID
  showRight(to: ViewTarget, options?: { remember: boolean }): void
  shown(view?: string): readonly { view: string; params: object; pane?: PaneId; place?: ViewPlace; front: boolean }[] // reaktiv; ohne `place` steht der Inhalt in einem Tab dahinter
  folder(): string | null // der Ordner der aktiven Ansicht, `null`: Hauptordner
  unsaved(what: ViewTarget): boolean
  covered(element?: Element, at?: Event): boolean // liegt ein Dialog, Menü oder Popup darüber? Mit `at`: als die Taste fiel
  sidebars: { readonly narrow: boolean; readonly left: boolean; readonly right: boolean; readonly widths: { window: number; left: number; right: number }; openArea(area: string, options?: { reveal: boolean }): void; close(side: 'left' | 'right'): void }
  drag: { readonly active: DragContent | undefined; start(content: DragContent): void; end(): void; mark(shell: HTMLElement): object | undefined }
  start: { block(provider?: string): string | undefined; state(provider: string): ProviderState; require(provider: string): Promise<boolean>; recheck(): void } // darf eine Session starten? `require` sagt an und öffnet die Fehlerbehebung; `ProviderState` enthält Version, Rohstand und Behebung
  announce(text: string): void
}
// … und was der Rahmen an ihr ruft (`expose`), alles wahlweise.
interface ViewExposed {
  focus(): boolean // nach dem Zeigen und nach einem Dialog; sonst nimmt der Rahmen die Hülle
  escape(): boolean // `true`: Die Ansicht hat Esc verbraucht; sonst entscheidet der Rahmen
  stage?(): HTMLElement | undefined // nur Terminal und Shell, bis Ticket 48: der Platz, den `EnvironmentTerminals.vue` füllt
}
// Ereignisse: `close`; nur mit `files` dazu `unsupported` mit einem Hinweis und einer der sechs Stände der
// Dateiansicht: loading, edit, readOnly, invalidAtStart, tooLarge, unavailable (Entscheidung 130).

type ViewFailure =
  | 'load-failed' // „Erneut versuchen“
  | 'render-failed' // „Erneut versuchen“
  | 'extension-off' // fehlgeschlagen oder abgeschaltet; das Wort nennt, welches
  | 'safe-start' // erst mit Nutzer-Erweiterungen erreichbar
  | 'unknown-type' // niemand meldet die Art an
  | 'invalid-params' // das Schema der Ansicht lehnt die Angaben ab
```

- **Titel und Status kommen aus `describe`, nicht aus einem Ereignis der Komponente.** ADR 0049 zeichnet höchstens zwei Tabs; Workspace-Liste, „Feld verschieben“ und Ansage brauchen Titel und Wort aber auch für die übrigen. Das ändert die erste Skizze (Ereignisse `title` und `attention`).
- **Rückfrage in zwei Schritten** (Entscheidung 113, wie heute `finishPanes` in `src/renderer/src/frame/view-transitions.ts`): `unsaved` und `leave` stehen im Renderer-Teil und lesen die Stores des Bereichs, nicht die Komponente. So zählt auch ein Entwurf in einem Tab dahinter (heute `src/renderer/src/explorer/parked-drafts.ts`). Der Rahmen sammelt die Inhalte, die ein Plan verlässt (`leavingPlan`, das heute nur Felder liefert; Seiten kommen dazu, auch in einem Tab dahinter), behält davon die mit `unsaved` und ruft `leave` je Ansicht einmal, nacheinander. Was ein Bereich heute von selbst sichert (Canvas, automatisches Speichern, Arbeitsstände, Studio, Chat-Entwürfe), sichert er schon in `leave`, still, und fragt nur, wenn das scheitert (Entscheidung 119). Was der Nutzer in einer Rückfrage wählt, wirkt dort noch nicht; das erste `'stay'` hält alles an, und nichts ist verworfen. Stehen alle Antworten fest, ruft der Rahmen erst jedes `save`, dann jedes `finish`; scheitert ein `save`, bleibt alles offen, und beim nächsten Versuch fragt die Ansicht wieder. Ein Wechsel des Tabs ruft nichts.
- **Fenster schließen und Beenden:** Der Rahmen ruft `leave` mit `window` bei jeder Ansicht, die es hat, auch ohne offenen Inhalt (`contents` leer): So melden sich Entwürfe der Arbeitsstände und eines verborgenen Studios wie heute über `addLeaveCheck`. `asking` geht als `app.checkingLeave` an den Hauptprozess, `revoke` nimmt eine gegebene Zustimmung zurück, die `drafts` aller Antworten gehen mit `app.answerLeave` mit. Ein anderes Fenster kann das Beenden noch abbrechen; darum verwirft `finish` bei `window` nichts endgültig, das geschieht erst mit dem Ende des Fensters. Der Rahmen hört `app.leaveRequested`, nicht mehr der Store `editing`. Es gibt immer genau einen Empfänger, denn der Client lässt nur die letzte Anmeldung gelten (`src/shared/contract/leave.ts`): Er fragt die alten Anmeldungen, jedes `leave` und die offenen Dateien, und erst danach wirkt eine Antwort.
- **Gilt ein Inhalt noch?** (Entscheidung 114) `resolve` läuft beim Laden der Anordnung und wenn sich die Stores ändern, die es liest. Es gibt neue Angaben zurück (neue ID einer Session, Wechsel in die Leseansicht), `'gone'` (archivierte Session, beendete Shell nach einem Neustart, gelöschte Datei) oder `'pending'` (die Liste lädt noch). Bei `'gone'` schließt der Rahmen das Feld ohne Rückfrage, die Nachbarn bekommen den Platz, ein dauerhafter Platz bleibt leer: wie heute `resolveWith` in `src/renderer/src/frame/layout-memory.ts` und `sidebar-follow.ts`. Hält ein Inhalt Ungespeichertes (`unsaved`), behandelt ihn der Rahmen nie als `'gone'`; das Löschen in der App bleibt wie heute. Mit `region` verwirft die rechte Leiste weiter Sessions, die dort nicht stehen dürfen. Bei `'pending'` bleibt es und zeigt die Ladeanzeige. Ohne `resolve` gilt der Inhalt immer. Meldet niemand die Art an, wird nichts gefragt und das Feld bleibt als „nicht verfügbar“. Tragen mehrere Ansichten einen Namen, gibt eine von ihnen `resolve`; danach rechnet das Register den Typ neu.
- **Gemerkter Name und Typ:** Im Feld und im gemerkten Tab stehen Name und Angaben, wie heute. Welcher Typ sie zeigt, rechnet das Register beim Zeigen. Tragen mehrere Ansichten denselben Namen, brauchen alle `takes`, sonst scheitert der Start; es gilt die erste, die ja sagt. Beispiel `session`: erst der Chat bei einer nativen Session (sie trägt immer `reading: true`), dann die Leseansicht bei `reading`, sonst das Terminal. Die Reihenfolge ist die der Anmeldung. `identity.of` ist für alle drei `session`, also ein Zuhause. `stored: false` haben die sechs Feldarten, die `storable` in `src/renderer/src/frame/layout-memory.ts` heute nicht merkt: `ticketCopy`, `worktreeFile`, `gitDiff`, `worktreeDiff`, `gitRemoteBranches` und `workflowRun`; ihr `name` in der laufenden Anordnung bleibt der heutige.
- **Schmale API ohne Props:** `src/renderer/src/frame/frame-api.ts` hält den Typ `FrameApi` und die reine Rechnung. Reine Module dürfen keinen Store importieren; darum gibt der Store `src/renderer/src/stores/frame-api.ts` dieselbe API an Stores, Composables und Erweiterungen, und ein reines Modul bekommt sie als Argument. Die vier Dienste aus Entscheidung 97 importiert ein Bereich weiter direkt.
- **Wohin jeder Import geht:** [Wege der Importe in Rahmen-Stores](../research/wege-rahmen-stores.md) nennt für jeden der 282 Importe ohne die vier Dienste Mitglied der API, Fähigkeit, Vertrag oder Umzug. Ticket 25 baut, was die Stufen 1 und 3 und Ticket 83 brauchen; jedes weitere Mitglied entsteht mit dem ersten Ticket, das es braucht, in der Form von oben. Eine andere Form braucht eine Entscheidung. `quiet` (Entscheidung 123) ist der Wechsel ohne den Nutzer, den `main` mit agenten-zugriff/10 bringt (`QuietSwitch` in `src/renderer/src/frame/view-transitions.ts`): Er fragt und sichert nie; ob er fragen müsste, sagt `unsaved` der Ansichten, die er verließe, und `pageGuarded` für Bereiche, die noch nicht umgezogen sind. `mayShow` bekommt alle Inhalte, die danach zu sehen wären, als `ViewTarget[]`. `onCommit` läuft, sobald der neue Stand steht, ohne Rückfrage noch im selben Aufruf (Entscheidung 128).
- **Was der Rahmen heute an Listen ruft:** „Alles einklappen“ und das Menü „Neu“ gehören in `head` der Ansicht; Kopf und Liste teilen sich den Store ihres Bereichs. „Im Explorer zeigen“ ist ein Befehl der Erweiterung `explorer`; `reveal` in `SidePanel.vue` deckt eine Session im Session-Baum auf und wird ein Befehl der Erweiterung `sessions`. Die Reiter des Studios in der rechten Leiste sind eine Ansicht des Studios, die den gemerkten Inhalt über `ViewHost` aufnimmt.
- **Die leere rechte Leiste** fragt `candidates('right')` und beschriftet mit `describe`. Damit verliert `RightSidebarEmpty.vue` seine zwei Importe.
- **Ein Inhalt, mehrere Plätze:** Öffnen führt zum bestehenden Feld oder Tab. Steht der Inhalt in der rechten Leiste, holt ihn das Öffnen im Arbeitsbereich dort heraus, und „in die Leiste“ holt ihn aus dem Feld, beides wie heute (Entscheidung 112). Melden sich mehrere Plätze zugleich, gilt rechte Leiste vor Feld vor eingebettetem Platz (Kachel); ein verdeckter Tab meldet seinen Platz ab. Einmalig ist der Inhalt aus `identity`.
- **Startanzeige und vorab getippte Tasten** gehören in die Ansicht des Terminals: Sie bleibt über den Platz hinweg montiert, kennt `place.active` und zeichnet `StartOverlay` selbst. Heute steht sie in `src/renderer/src/components/terminal/PaneTerminal.vue:67` und `src/renderer/src/components/frame/RightSidebarContent.vue:164`. `LayoutPane.vue` und `RightSidebarContent.vue` verlieren beides (Tickets 35 und 36).
- **Fokus:** Die Ansicht nimmt `place.shell`, statt nach `.fullscreen` und `.shell-pane` zu suchen (`src/renderer/src/composables/use-session-terminal-focus.ts:52`, `use-shell-terminal.ts:106`; Ticket 48).
- **Mitlaufender Teil:** Es bleibt bei `followers`; der Abgleich der Terminals mit den Sessions ist ein Folger der Erweiterung `terminal`.
- **Ort der Typen:** `src/renderer/src/frame/view-contract.ts` als reines Modul. Komponenten stehen dort als `object`, wie heute in `plugins/define.ts`; `watch` steht nur in Stores. So braucht die ESLint-Regel für reine Module keine Ausnahme.
- **Terminal im Übergang:** Bis Ticket 48 ist die Komponente von `terminal.session` und `terminal.shell` der heutige Platzhalter (`PaneTerminal.vue`, `ShellPane.vue`): Er meldet `EnvironmentTerminals.vue` nur den Platz. `moves` und `kept` setzt das Terminal erst mit Ticket 48.
- **Gleich geladen** (`eager`) ist, was `LayoutPane.vue`, `MainPages.vue`, `SidePanel.vue` und `EnvironmentTerminals.vue` heute statisch importieren (Entscheidung 101): Terminal, Shell, Vorschau, Leseansicht, Archiv, Beendete, Einstellungen mit Navigation, Explorer, Session-Liste, Arbeitsstände und die Listen für Features, Workflows und Workspaces. Ihr Code kommt mit `EnvironmentView.vue`, nicht mit dem Einstieg, und das bleibt so.
- **Gleiche Namen in einem Manifest** (Entscheidung 131): Heißen Seite, Ribbon-Bereich und Dateiansicht einer Nutzer-Erweiterung gleich, behält die Seite den Namen als Ansicht; die beiden anderen bekommen beim Übersetzen je einen festen Zusatz in der Typ-ID. Im Manifest und in dem, was gemerkt wird, ändert sich nichts.

Deckung: A3 `regions`, `stored`, Typ-ID · A5 `replaceable`, `replaces` · A8 `focus`, `escape`, `navigate`, `describe`, `announce` · A15 `keep`, `moves`, `identity`, `kept` · A10 `stored`, `name`, `resolve` · A16 `unsaved`, `leave`, `attention` · A17 `FrameApi` · A18 `ViewFailure`.

### Rechte Leiste

Der gewählte Inhalt wird gemerkt. Git-Leiste und Prüf-Chat (`workflow/ReviewChat.vue`) verdrängen ihn heute nur vorübergehend; der Inhalt darunter bleibt montiert (`src/renderer/src/components/frame/EnvironmentRightSidebar.vue:14` und `:17`). Beide werden Ansichten in `right`, gezeigt mit `showRight(…, { remember: false })`: Der Rahmen blendet den gemerkten Inhalt aus und nach dem Schließen wieder ein. Der Prüf-Chat braucht damit keinen eigenen Weg.

### Behälter nur für Kern-Erweiterungen

| Behälter | Nur für | Gilt auch ohne Umgebung |
| --- | --- | --- |
| Titelzeile (Entscheidung 40) | Remote Control, Schalter des Whiteboards, Aufmerksamkeit | nur der Schalter, über `windowParts` |
| Stapel des Fensters (Entscheidungen 66 und 93) | Freigabe-Anfragen, leiser Vorschlag eines Agenten | nein |

In einer Umgebung stehen beide im Renderer-Teil der Kern-Erweiterung:

```ts
// src/renderer/src/plugins/define.ts: nur Kern-Erweiterungen, geschlossene Plätze
interface CoreOnlyParts {
  titleBar?: { place: 'attention' | 'remote-control'; load: () => Promise<{ default: object }> } // Entscheidung 40
  windowStack?: { load: () => Promise<{ default: object }> } // Entscheidungen 66 und 93, heute `agent-access`
}
```

Beide und `windowParts` haben keine Form im Manifest. Das folgt aus „nur für Kern-Erweiterungen“ (Entscheidungen 40, 66 und 83) und ist die benannte Ausnahme von A20. Ein Manifest, das sie, `views` oder `replaces` nennt, wird abgelehnt (Entscheidung 108): `readManifest` (`src/shared/extension-api/manifest.ts`) prüft die Schlüssel unter `contributes`, bevor `manifestSchema` liest, denn das Schema streicht unbekannte still; das Ergebnis ist wie heute `invalid-manifest`. Die Liste der Erweiterungen nennt den Grund.

**Welche Tabelle gilt:** „Ziel je Art von Beitrag“ ist die Quelle dafür, was aus einer Art wird. Wer in einen Behälter beitragen darf (Kern, Nutzer), sagt die Tabelle in `docs/erweiterungs-api.md`, die erweiterungen/86 anlegt.

**Befund:** Die Beiträge gelten heute erst mit einer Umgebung: `providePluginSlots()` läuft im Setup von `EnvironmentView.vue` (`src/renderer/src/components/frame/EnvironmentView.vue:108`), `App.vue` lädt das Whiteboard selbst (`src/renderer/src/App.vue:59` und `:146`) und lässt die Konten folgen (`:90`). Startseite, Titelzeile der Startseite und Whiteboard haben keine. Betroffen sind `App.vue` → `WhiteboardHost.vue` und `stores/whiteboard`, `TitleBarShell.vue` → `stores/whiteboard` und `App.vue` → `stores/accounts` (Tickets 41, 58 und 59).

### Teile für das ganze Fenster

Was auch ohne Umgebung gilt, steht in einer zweiten, kleinen Liste (Entscheidung 83). Sie liegt neben `plugins/index.ts`, damit `App.vue` nicht alle Renderer-Teile in den Einstieg zieht.

```ts
// src/renderer/src/plugins/window.ts: nur Kern-Erweiterungen, heute `whiteboard` und `accounts`
interface WindowContribution {
  id: CorePluginId
  overlay?: {
    load: () => Promise<{ default: object }> // erst beim Zeigen
    state: () => { shown: boolean; blocking: boolean } // liest den Store des Bereichs
    close: () => void // auch, wenn der Lader scheitert; dann zeigt der Rahmen einen Hinweis mit Grund
  }
  unsaved?: () => boolean // wie im Ansichts-Vertrag, für Fenster schließen und Beenden
  leave?: (hold: LeaveHold) => Promise<LeaveDecision[] | 'stay'>
  titleBar?: object // gleich geladen, die Titelzeile steht beim Start; das Budget prüft es
  follow?: () => void // läuft mit, solange das Fenster steht (heute die Konten)
}
```

`App.vue` und `TitleBarShell.vue` lesen nur noch diese Liste. Gebaut wird sie mit Ticket 41; 58 und 59 nutzen sie.

### Antworten zu Ticket 13

Die sieben offenen Fragen sind beantwortet: Whiteboard (83), Einrichtung (84), Startseite (85), Suche (86), Diff in `ui/` (87), neue Fähigkeiten und Nutzer-Erweiterungen (88), Grenze für Zeigen und Umhängen (89). Sechs weitere Wege nennt Entscheidung 90. Den Weg je Import nennt [Importe ohne klare Stufe](../research/importe-ohne-stufe.md).

### Ersetzen

Eine Erweiterung nennt in `replaces` die Typ-ID. Das Register wählt je Typ einen Anbieter mit derselben Rechnung wie `chooseProviders` bei den Fähigkeiten. Eine Wahl des Nutzers gibt es in diesem Plan nicht (Entscheidung 33). Die eingebaute Ansicht bleibt immer als Rückfall angemeldet. Ersetzen lässt sich nur eine Ansicht, die sich ersetzbar erklärt (A5); den Ausfall regelt A18.

### Verworfen in Ticket 13

- **Titel und Status als Ereignisse der Komponente** (die erste Skizze): Ein Inhalt, den niemand zeichnet, meldet nichts; Workspace-Liste und Ansage brauchen ihn aber.
- **Der Platz bestimmt die Lebensdauer:** Der Versuch aus Ticket 12 zeigt, dass nur der Bereich weiß, welche Inhalte leben.
- **Einrichtung und Startseite über Beiträge:** Auf der Startseite gibt es noch keine Beiträge, und sie dort zu laden, kostet Einstieg für Bausteine, die keinen Bereich brauchen.
- **Nichts ändern, die Behälter nach Maß behalten:** Eine neue Ansicht in Feld oder rechter Leiste ändert dann weiter neun Dateien des Rahmens, und `plugin-slots.ts` importiert weiter Typen der Bereiche. Dass ein neuer Einhängepunkt die Host-API ändert, gilt vor und nach dem Umbau und ist kein Grund.

### Verworfen: nur die bestehenden Behälter nutzen

Die Seite einer Kern-Erweiterung steht schon heute in ihren Daten (`docs/howto/neue-kern-erweiterung.md`); eine Seite und ein Ribbon-Bereich kosten dort keine Datei des Rahmens. Die Kernbereiche auf diese Behälter umzuziehen und die Grenze einzufrieren, wäre der kleinere Weg. Er reicht nicht, weil die Behälter je einen eigenen Weg haben (`pages`, `paneKinds`, `panes`, `sidebarLists`) und drei Dinge nicht können: dieselbe Ansicht in mehr als einer Region zeigen, die Lebensdauer einer Ansicht erklären (Terminal, Board) und eine Ansicht je Typ ersetzen. Stufe 0 (Grenze einfrieren) gilt für beide Wege und bringt ihren Nutzen auch allein. Nicht belegt ist, warum Arbeitsstände, Kosten, Importseite und Projektkarte nach erweiterungen/03 trotzdem direkt in `MainPages.vue` entstanden.

Der mittlere Weg (Stufe 0, Register, Felder und rechte Leiste, Probe) ist nicht verworfen, sondern seit Entscheidung 96 das erste Inkrement. Ob mehr folgt, entscheidet sich danach an den Schwellen aus Entscheidung 99.

## Entscheidungen

1. **Kernbereiche sind feste Kern-Erweiterungen** (Luis, 24.12.2026). Sessions, Board, Explorer, Workflows, Einstellungen und Kosten melden sich über die Plugin-API an wie Git. Das schärft Q11 aus dem Plan Erweiterungen: „fest“ heißt nicht abschaltbar, nicht „außerhalb der API“. · betrifft A1, A4
2. **Ersetzen je Ansichtstyp** (Luis, 24.12.2026). Keine Übernahme ganzer Regionen. · betrifft A3, A5
3. **Erst Kern, dann Nutzer** (Luis, 24.12.2026). Das Modell entsteht an den Kern-Erweiterungen und gilt als `unstable`. Nutzer-Erweiterungen folgen nach #289. Nachtrag: #289 ist seit dem 21.12.2026 gemergt; den neuen Auslöser nennt Entscheidung 21. · betrifft Umfang
4. **Kein Umzug nach `features/`.** architecture/76 gilt weiter. Die Grenze entsteht über Zonen, nicht über Ordner. · betrifft A1
5. **Erweiterungen schreiben nur in Behälter des Hosts.** ADR 0021 gilt weiter. · betrifft A8
6. **Die Zuordnung von Stores und Composables ist eine gepflegte Liste** (Luis, 24.12.2026): Datei → Bereich oder Rahmen, von fallow gelesen. Keine Unterordner in `stores/` und `composables/`: Ein Umzug von rund 570 Dateien träfe jeden offenen Pull Request, aus demselben Grund wie in architecture/76. · betrifft A1, A13
7. ~~**Kein Clickdummy für die Stufen 0 bis 5** (Luis, 24.12.2026), weil sich dort kein Bildschirm ändert.~~ · zurückgenommen am 24.12.2026: Die Begründung stammte vom Autor des Plans und war falsch. Feste Kern-Erweiterungen bekommen eine Zeile in Einstellungen › Erweiterungen, ab Stufe 2 ändert sich also ein Bildschirm. G4 ist wieder offen (Entscheidung 8). · betrifft A6
8. **Feste Kern-Erweiterungen stehen in Einstellungen › Erweiterungen** (Luis, 24.12.2026), mit dem Wort „fest“ und ohne Schalter, wie Git heute. Das ist die eine sichtbare Änderung vor Stufe 6: Ausnahme in A6, Eintrag in `docs/breaking-changes.md`, und G4 prüft diesen Bildschirm. · betrifft A4, A5, A6
9. **Rahmen ist, was ohne geöffnete Umgebung läuft** (Luis, 24.12.2026): Startseite, Einrichtung, app-weite Dialoge und `ui/`. Alles andere meldet sich als Erweiterung an, siehe „Einteilung“. · betrifft A1, A4
10. **Die Probe ist das Terminal, dazu eine kleine Ersetz-Probe** (Luis, 24.12.2026). Das Terminal geht über Kachel, Feld und rechte Leiste durch den Ansichts-Vertrag. Braucht es dafür einen Behälter nach Maß im Rahmen, ist die Hypothese widerlegt. Eine Test-Erweiterung ersetzt in Stufe 2 eine eingebaute Ansicht, ohne Oberfläche für die Wahl. · betrifft Hypothese, A5, A8, A14
11. **Das Ergebnis misst eine Probe-Erweiterung in der CI** (Luis, 24.12.2026). Sie bringt eine Ansicht und einen Ribbon-Bereich mit; ein Test prüft, dass dafür keine Datei des Rahmens und der Host-API geändert wird. Die sechs Zählungen bleiben Hilfsgrößen. · betrifft Ziel, A14
12. **Eine Bühne widerlegt die Hypothese nur, wenn der Rahmen sie kennt** (Luis, 24.12.2026). Braucht der Rahmen für das Umhängen des Terminals eine Datei oder einen Behälter eigens für das Terminal, ist die Hypothese widerlegt. Eine Bühne, die über denselben Vertrag läuft wie jede Ansicht und die auch ein anderer Bereich anmelden könnte, zählt nicht. · betrifft Hypothese, A8
13. **Ersetzbar ist nur, was sich so erklärt** (Luis, 24.12.2026). Die Vorgabe ist „nicht ersetzbar“. Gesperrt bleiben Ansichten, die in eine Session schreiben (Session, Terminal), und die Liste der Erweiterungen. Für Nutzer-Erweiterungen gilt später dieselbe Liste, nie eine weitere. · betrifft A5
14. **Die Wahl des Anbieters gilt dort, wo der Schalter der Erweiterung gilt** (Luis, 24.12.2026), an derselben Stelle gespeichert. Alle Fenster folgen sofort; ein Fenster, das die Ansicht zeigt, tauscht nach der Rückfrage. Nachtrag: gilt für den Plan der Nutzer-Erweiterungen (Entscheidung 33). · betrifft A5, A19
15. **Ausfall ist eine geschlossene Menge von vier Gründen** (Luis, 24.12.2026): Lader, Zeichnen, Erweiterung fehlgeschlagen oder abgeschaltet, abgesicherter Start. Dann gilt die eingebaute Ansicht, sonst „nicht verfügbar“ mit Grund. · betrifft A18
16. **Abschalten bei offener Arbeit fragt je Fenster** (Luis, 24.12.2026), wie `plugins/leaving.ts` heute bei Dateien. Erst abbauen, dann montieren; Fokus und Ansage danach. Nachtrag: Der Tausch gehört in den Plan der Nutzer-Erweiterungen (Entscheidung 33). · betrifft A19
17. **ADR 0049 gewinnt vor der Erklärung der Ansicht** (Luis, 24.12.2026). „Montiert bleiben“ ist ein Wunsch. Eine Ansicht steuert Fokus, Esc, Verlauf und Tabs nicht über Stores des Rahmens; Lesen und `navigate` gehen über eine schmale API. A8 ist in A8 und A15 bis A17 geteilt. · betrifft A8, A15, A16, A17
18. **A10 ist „muss“, und der Vertrag `stored-layout` kommt in den Umfang** (Luis, 24.12.2026), als benannte Ausnahme: Das Schema wird offen, der Hauptprozess speichert weiter nur. Unbekanntes bleibt erhalten, auch Seiten in Tabs und Bereiche in `sidebarTabs` und `ribbonOrder`. · betrifft A10, Umfang
19. **Das Raster ist eine Ansicht der Sessions, keine Region** (Luis, 24.12.2026). Titelzeile und Überlagerungen bekommen keine neuen Beiträge: Die Titelzeile gehört dem Rahmen, Überlagerungen nehmen Dialoge über den bestehenden Behälter. Stufe 4 ist nur die Statusleiste. „Ansicht“ und „Region“ stehen im Glossar. Nachtrag: Die Titelzeile nimmt doch Beiträge, die Statusleiste Komponenten (Entscheidung 36). · betrifft A2
20. **„Nach Maß“ heißt: genau ein Bereich liest den Beitrag** (Luis, 24.12.2026). Er wird eine Fähigkeit; der Katalog bleibt beim Kern. Die Zuordnung hat drei Klassen (Rahmen, gemeinsam, Bereich); gelistet sind nur Rahmen und gemeinsam. Das schärft Entscheidung 6. · betrifft A7, A13
21. **Die Hypothese gilt ab dem Ende von Stufe 1** (Luis, 24.12.2026); Stufe 1 ändert die Host-API einmal. Nach Stufe 2 wird entschieden: Ist die Terminal-Probe widerlegt oder der Test aus A14 nur mit Änderung am Rahmen grün, wird geparkt, und der Plan geht zurück nach G2. Nutzer-Erweiterungen hängen an Stufe 6 und bekommen einen eigenen Plan; bis dahin ist jede neue Art von Beitrag als Daten im Manifest ausdrückbar. In den Stufen 0 bis 5 ändert sich keine `expect`-Zeile bestehender Tests. Das löst den Auslöser aus Entscheidung 3 ab. Nachtrag: Entschieden wird nach Stufe 3 (Entscheidung 41). · betrifft Hypothese, Umfang, A20, A21
22. **Die Typ-ID einer Ansicht ist `<erweiterung>.<name>`** (Luis, 24.12.2026). Eine Ansicht ist nur, was in linker Leiste, Hauptbereich oder rechter Leiste steht. Alte gespeicherte Namen bleiben lesbar. · betrifft A3, A6
23. **Die Liste der Erweiterungen gehört zum Rahmen** (Luis, 24.12.2026). Scheitert eine feste Erweiterung, zeigt ihre Region „nicht verfügbar“ mit Grund und „Erneut versuchen“; die Liste läuft ohne jede Erweiterung. · betrifft A18, Einteilung
24. **Die Ersetz-Probe ersetzt die Seite Kosten** (Luis, 24.12.2026): Sie zieht in Stufe 2 um, schreibt in keine Session und hält keinen Entwurf. · betrifft A14
25. **G4 prüft die festen Zeilen an einem Clickdummy** (Luis, 24.12.2026) aus den echten Komponenten, in beiden Sprachen und mit Tastatur. Ein zweiter Clickdummy für die Wahl des Anbieters folgt vor Stufe 6. Nachtrag: Der zweite entfällt hier mit Entscheidung 33. · betrifft G4
26. **Die Invarianten der Sessions gehören dem Bereich Sessions** (Luis, 24.12.2026), nicht dem Rahmen. Der Rahmen setzt nur „ein Zuhause je Inhalt“ im Register durch. Ein eigenes Ticket klärt das vor Stufe 5; das ADR zu G5 hält es fest. · betrifft A15, Stufe 5
27. **Von `dialogs/` zählen nur die 10 app-weiten Dateien zum Rahmen** (Luis, 24.12.2026). Die 40 fachlichen gehören ihrem Bereich, ohne Umzug, über die Liste aus A13. Die beiden Sammelwirte werden ein Wirt des Rahmens. · betrifft A1, A13
28. **Suche und Startstatus sind Rahmen, das Whiteboard ist eine schaltbare Erweiterung** (Luis, 24.12.2026). Die Suche ist Hülle; ihre Quellen melden die Bereiche an. Nachtrag: In diesem Plan ist das Whiteboard fest (Entscheidung 35). · betrifft Einteilung, A4
29. **Fest sind Vorschau, Arbeitsstände und Agentenzugriff mit MCP-Server; schaltbar sind Projektkarte und Import** (Luis, 24.12.2026). Kosten bleibt fest. Nachtrag: In diesem Plan sind auch Projektkarte und Import fest (Entscheidung 35). · betrifft Einteilung, A4
30. **Die Probe-Erweiterung lebt in den Unit-Tests** (Luis, 24.12.2026), als Ausbau von `tests/support/ribbon-probe.ts`. Die gebaute App bekommt keinen eigenen Weg; den Nachweis dort bringt eine Nutzer-Erweiterung im späteren Plan. · betrifft A14
31. **Der Umstieg vom Store `view` geht schrittweise** (Luis, 24.12.2026). Die Dateien außerhalb des Rahmens, die ihn importieren (115 außerhalb von `components/frame/`), sind eine Liste, die nur schrumpft; eine Datei steigt um, wenn ihr Bereich durch das Register geht. · betrifft A17
32. **Die festen Kern-Erweiterungen stehen als eingeklappte Gruppe „Immer an“** (Luis, 24.12.2026) unter den schaltbaren Zeilen des Abschnitts „Eingebaut“, mit ihrer Zahl; aufgeklappt zeigt sie je Erweiterung eine Zeile mit dem Wort „fest“. Gewählt am [Clickdummy](../prototype/feste-erweiterungen/README.md) gegen die Zeilen in der Liste und die offene Gruppe. Offen bleiben: welche Zeilen es gibt, was aus „Fenster“ und „Einrichtung“ der heutigen Zeile wird und wo eine fehlgeschlagene feste Erweiterung steht. · betrifft A4, A6, G4
33. **Der Umfang schrumpft: Wahl und Tausch beim Ersetzen gehören in den Plan der Nutzer-Erweiterungen** (Luis, 24.12.2026), nach der zweiten Prüfung (`problem` 5, `anforderungen` 8). Hier bleibt die Mechanik: Eine Ansicht erklärt sich ersetzbar, das Register wählt je Typ einen Anbieter, die Probe ersetzt die Seite Kosten. A19 entfällt hier, der zweite Clickdummy auch. · betrifft Umfang, A5, A19, Stufe 6
34. **Elf neue feste Kern-Erweiterungen, `environment-file` gehört zu `settings`** (Luis, 24.12.2026): `sessions`, `terminal`, `board`, `workflows`, `explorer`, `preview`, `work-contexts`, `settings`, `costs`, `autopilot`, `agent-access` (mit MCP-Server). Die Tabelle steht unter „Die neuen Kern-Erweiterungen“. · betrifft A4, Einteilung, G4
35. **Projektkarte, Import und Whiteboard sind in diesem Plan fest** (Luis, 24.12.2026). Schaltbar wäre eine neue Funktion mit sichtbaren Folgen und bräche A6; sie wird ein eigenes Ticket danach. Das ändert die Entscheidungen 28 und 29 in diesem Punkt. · betrifft A4, A6, Einteilung
36. **Fachliches in Titelzeile, Statusleiste und Köpfen wird ein Beitrag** (Luis, 24.12.2026). Die Statusleiste nimmt Komponenten über den bestehenden Behälter `statusItems`, die Titelzeile bekommt einen Behälter für Komponenten, und was im Kopf eines Feldes oder der Seitenleiste zu einer Ansicht gehört, bringt die Ansicht mit. Sichtbar ändert sich nichts. Das ändert Entscheidung 19 („Titelzeile: nichts“) und steht gegen Punkt 5 der Entscheidung vom 18.12. im Plan Erweiterungen („Keine Behälter `titleBarItems`“); der ADR zu G5 hält den Wechsel fest. Die Rückfrage zum Punkt vom 18.12. beantwortet Entscheidung 40. · betrifft A1, A2, A6, Stufe 4
37. **Die Terminal-Probe ist ein Versuch zum Wegwerfen in Stufe 1** (Luis, 24.12.2026), bevor die Host-API einfriert. Bestanden ist sie, wenn dabei `EnvironmentTerminals.vue` und die vier Bühnen-Props aus `EnvironmentView.vue` entfallen. Eine „Bühne“ als allgemeine Art von Beitrag ist dann Teil der API und widerlegt nichts. · betrifft Hypothese, A15, Stufen 1 und 2
38. **Das Ergebnis misst der Diff des Commits der Probe** (Luis, 24.12.2026). Die Probe-Ansicht steht in einem Feld mit eigener Art und in der rechten Leiste; gemessen wird gegen die volle Pfadliste des Rahmens und der Host-API. Den Ausgangswert liefert eine Nachzählung auf `main`. · betrifft Ziel, A14
39. **Für Stores und Composables gilt ein eigenes Kriterium** (Luis, 24.12.2026): Rahmen ist, was Zustand der Hülle hält; gemeinsam ist, was mindestens zwei Bereiche nutzen und selbst keinen importiert; alles andere gehört seinem Bereich. Die Liste der heute vom Rahmen importierten entsteht als Entwurf. · betrifft A1, A13
40. **Der Behälter der Titelzeile gilt nur für Kern-Erweiterungen und nur für das, was dort heute steht** (Luis, 24.12.2026): Remote Control, Schalter des Whiteboards, Aufmerksamkeit. Neue Knöpfe bleiben ausgeschlossen. Das kehrt Punkt 5 der Entscheidung vom 18.12. im Plan Erweiterungen („Keine Behälter `titleBarItems`“) in diesem Umfang um; der ADR zu G5 hält es fest. · betrifft A2, Entscheidung 36
41. **Das kleinste Inkrement sind die Stufen 0 bis 3** (Luis, 24.12.2026). Die Probe aus A14 braucht ein Feld mit eigener Art und die rechte Leiste; Felder kommen in Stufe 3 aus dem Register, und die rechte Leiste kommt dort dazu. „Weiter oder parken“ fällt nach Stufe 3. Nachtrag: Stufe 3 kommt vor Stufe 2, entschieden wird danach (Entscheidung 96). · betrifft Umfang, A14, Stufen 2 und 3, Entscheidung 21
42. **Die Komponenten-Bibliothek bekommt einen eigenen Plan im selben Bereich** (Luis, 24.12.2026), eingeordnet über `intake-work`. In diesem Plan bleibt die Naht: `ui/` und die Dienste für Dialoge, Hinweise und Fehler zählen zur Host-API, und `stores/notices.ts` verliert seine fachlichen Arten. · betrifft Umfang, A22
43. **Nuxt UI ist zuerst Vorbild für die Schnittstelle** (Luis, 24.12.2026): ein Wirt wie `UApp`, `useOverlay` und `useToast`, Props `color`, `variant`, `size`, benannte Slots. Ob es Abhängigkeit wird, entscheidet ein Versuch im Plan der Bibliothek mit gemessener Größe des Bündels. Nachtrag: Es wird keine Abhängigkeit, der Versuch entfällt (Entscheidung 68). · betrifft Plan der Komponenten-Bibliothek
44. ~~**Erst die Bibliothek, dann je Bereich umstellen** (Luis, 24.12.2026): Ein Bereich stellt auf die Basis-Komponenten um, wenn er in Stufe 5 umzieht, bei gleichem Aussehen. Jede Datei wird so nur einmal angefasst; Umzug und Umstellung landen dafür in einem Schritt.~~ · zurückgenommen am 24.12.2026 mit Entscheidung 62 · betrifft Stufen 4 und 5, A6
45. **Erweiterungen bekommen die Komponenten über `@minimap/extension-api`** (Luis, 24.12.2026), als `unstable` markiert. Zuerst nutzen sie die Kern-Erweiterungen, Nutzer-Erweiterungen folgen mit ihrem Plan. Nachtrag: Die Herausgabe gehört in den Plan der Bibliothek (Entscheidung 63). · betrifft A22
46. **„Fenster“ und „Einrichtung“ entfallen aus der Liste der Erweiterungen** (Luis, 24.12.2026). Sie sind Rahmen; die Gruppe „Immer an“ zählt nur Erweiterungen. · betrifft A6, G4
47. **Eine fehlgeschlagene feste Erweiterung öffnet die Gruppe** (Luis, 24.12.2026): Die Gruppe klappt von selbst auf, ihre Überschrift nennt die Zahl („Immer an 16 · 1 fehlgeschlagen“), und die Zeile bleibt in der Gruppe mit dem Wort „fehlgeschlagen“ und dem Grund. · betrifft A18, G4
48. **Die Hypothese gilt je Art von Beitrag ab ihrer Stufe und nur für Bereiche ohne eigenen Einhängepunkt** (Luis, 24.12.2026). Eine neue Fähigkeit bleibt eine Änderung der Host-API. Die Tabelle steht unter „Hypothese“. · betrifft Hypothese, A7, Entscheidung 21
49. **Ansicht in Ansicht, „gezeichnet“ statt „montiert“, Einmaligkeit je Inhalt** (Luis, 24.12.2026). Eine Ansicht darf andere über `ViewHost` aufnehmen; die Obergrenze aus ADR 0049 gilt für das Zeichnen, geparkte Terminals bleiben montiert; einmalig ist der Inhalt, den der Typ benennt. · betrifft A15
50. **`src/shared/settings.ts` kommt in den Umfang** (Luis, 24.12.2026). Ein unbekannter Bereich in `sidebarTabs` und `ribbonOrder` bleibt gespeichert, zeigt keinen Knopf und kommt mit seiner Erweiterung wieder; A10 gilt auch für die rechte Leiste. · betrifft Umfang, A10
51. **Die App schreibt weiter die alten Namen** (Luis, 24.12.2026); die Typ-ID ist nur Schlüssel des Registers. Ein Ersetzer nimmt das Schema der Angaben der ersetzten Ansicht. Gesperrt ist, was sich nicht ersetzbar erklärt; ein Test im Bereich sichert das für Session und Terminal, der Rahmen führt keine Liste. · betrifft A3, A5, A6
52. **Fällt die Erweiterung `settings` aus, zeigt der Rahmen einen Weg zur Liste der Erweiterungen** (Luis, 24.12.2026). Der abgesicherte Start bleibt: keine Nutzer-Erweiterungen, Kern-Erweiterungen laufen. · betrifft A18
53. **Die Sperre für Stores des Rahmens wird am Ende von Stufe 1 scharf** (Luis, 24.12.2026). Stufe 0 schreibt die Listen nur auf. Geprüft werden alle Stores, die die Liste aus A13 als Rahmen führt. Nachtrag: ausgenommen sind vier gemeinsame Dienste (Entscheidung 97). · betrifft A17, Stufen 0 und 1
54. **A20 prüft ein Unit-Test je neue Art von Beitrag** (Luis, 24.12.2026): Ein Manifest-Beispiel übersetzt `manifestToPlugin` in dieselben Daten. Fähigkeiten bleiben Nutzern verschlossen, als benannte Ausnahme. Nachtrag: Das gilt nur für neue (Entscheidung 88). · betrifft A20
55. **Die Testregel gilt im Wortlaut ihrer Quelle** (Luis, 24.12.2026): keine `expect(`-Zeile entfernt oder geändert gegenüber `main`, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen; ein Test, der mit seiner Datei umzieht, gilt als bestehend. · betrifft A21
56. **Konten sind eine eigene feste Kern-Erweiterung `accounts`** (Luis, 24.12.2026): Kontingent in der Statusleiste, zwei Dialoge, der Abschnitt der Einstellungen, `stores/accounts`. Die Gruppe „Immer an“ hat damit 16 Zeilen. · betrifft A4, Einteilung, G4
57. **Die zwölf unklaren Stores und Composables sind zugeordnet** (Luis, 24.12.2026). Rahmen: `environment`, `startup`, `plugin-register`, `user-extensions`, `use-environment-followers`, `use-environment-lifecycle`, `use-sandbox-moving`; die beiden `use-environment-*` verlieren ihre Importe von Bereichen. Gemeinsam: `use-row-menu`. Bereich: `git-bar` zu Git, `accounts` und `use-provider-quota` zu Konten. `use-terminal-slots` entfällt mit dem Terminal-Versuch (Entscheidung 37). · betrifft A1, A13
58. **Jede Stufe meldet die Ansichten ihrer Region an, bevor der Bereich umzieht** (Luis, 24.12.2026). Ein Ticket in Stufe 1 legt die 15 neuen festen Kern-Erweiterungen als Hülle an, mit der Gruppe „Immer an“. Die Stufen 1 bis 4 melden darüber die Ansichten und Beiträge ihrer Region an; Stufe 5 zieht je Bereich den Rest um: Stores, Composables, Dialoge, Statuswörter. Das schließt die Lücke aus der Nachzählung: 34 der 36 Importe der Stufen 1 bis 4 zeigen in Bereiche, die sonst erst in Stufe 5 Erweiterung würden. · betrifft A4, A6, Stufen 1 bis 5
59. **Der Schnitt entsteht vor G2, G3 und G5; die Gates bleiben offen** (Luis, 24.12.2026). Entwurf, ADR, dritte Prüfung und Gate-Urteil sind die Tickets 13 bis 15 und blockieren jedes Bau-Ticket ab Stufe 1. Vorher laufen nur der Terminal-Versuch (12) und Stufe 0 (16 bis 20). Das weicht von `slice-tickets` ab, das G3 bis G5 erfüllt oder mit Grund übersprungen verlangt; der Grund: Der ganze Umbau soll als Tickets im Pull Request stehen. Ändert ein Gate den Plan, werden die betroffenen Tickets nachgeführt. · betrifft Stufen, Gates
60. **Die Importe ohne Stufe sind zugeordnet oder warten auf den Entwurf** (Luis, 24.12.2026). Zugeordnet: was im Kopf von Seitenleiste und Feld zu einer Ansicht gehört (Stufen 2 und 3), die Module des Rahmens in Fachordnern und die Fachdateien ohne Region (Stufe 0), die Zugdaten (oberflaechen-architektur/07). Bis zum Entwurf aus Ticket 13 tragen `needs-info`: Titel und Statuswort eines Inhalts (37), der Wirt für Dialoge und Hinweise (43, wartet auf die Bibliothek), die Behälter nach Maß (62), Einrichtung und Start (64), Suche und `ui/` (65), `OperationStack`, `WhiteboardHost`, der Prüf-Chat und die übrigen Importe ohne Art von Beitrag (66). Nachtrag: 37 und 43 sind mit den Entscheidungen 65 und 63 baubar, der Stapel des Fensters ist Ticket 72 (Entscheidung 66). · betrifft A1, A2, Stufen
61. **Kein Clickdummy für „nicht verfügbar“** (Luis, 24.12.2026), weder für eine Region noch für den Ausfall der Einstellungen: Beide nehmen das Aussehen des heutigen unbekannten Feldes. · betrifft A18, G4
62. **Umzug und Umstellung sind getrennt** (Luis, 24.12.2026). Die Umzüge der Stufe 5 laufen ohne Umstellung auf Basis-Komponenten; stellt die Bibliothek um, schneidet sie eigene Tickets je Bereich. Der Preis: Dateien werden zweimal angefasst. Das nimmt Entscheidung 44 zurück; der Grund: Die Prüfung der Bibliothek vom 24.12.2026 hält G1 und G2 für nicht erfüllt, und 16 Umzüge hingen an ihr. · betrifft Stufe 5
63. **A22 ist geteilt** (Luis, 24.12.2026). Im Rahmen bleiben der eine Wirt für Dialoge, Hinweise und Fehler und `stores/notices.ts` ohne fachliche Arten (Ticket 43). Die Herausgabe von Diensten und Basis-Komponenten über `@minimap/extension-api` gehört in den Plan der Bibliothek; das ändert Entscheidung 45. · betrifft A22, Stufe 4
64. **#357 ist der Plan-PR; gebaut wird in eigenen Pull Requests** (Luis, 24.12.2026): einer je Stufe über `start-pr`, in Stufe 5 einer je Bereich. · betrifft Stufen Nachtrag (Befund vom 24.12.2026, nach Entscheidung 72): Der Autopilot öffnet je Ticket einen eigenen Draft-PR in den Branch, der im Hauptordner ausgecheckt ist (ADR 0029, always-on-agents Q90); einen PR je Stufe gibt es mit ihm nur, wenn dort ein Stufen-Branch ausgecheckt bleibt. Geändert mit Entscheidung 74: Gebaut wird direkt auf #357.
65. **Titel und Statuswort gehören in den Ansichts-Vertrag** (Luis, 24.12.2026). Die Ansicht meldet Titel und Statuswort ihres Inhalts (Text und Art), der Rahmen zeichnet beides. · betrifft A8, A16
66. **Der Stapel des Fensters bekommt einen Behälter** (Luis, 24.12.2026), wie die Titelzeile: nur für Kern-Erweiterungen und nur für das, was dort heute steht, die Freigabe-Anfragen des Agentenzugriffs (Ticket 72). · betrifft A2
67. **Die Probe „Entfernen“ läuft auch für feste Kern-Erweiterungen** (Luis, 24.12.2026). Jeder vollständige Umzug (Explorer, Kosten, Stufe 5) endet mit `npm run probe:remove -- <id>`: Ohne die Erweiterung prüfen die Typen des Rests. · betrifft A1, A4, Stufen 2 und 5 Nachtrag: `--list` nimmt die 15 neuen festen Erweiterungen mit Ticket 26 auf, `git` bleibt ausgenommen (architecture/130). Solange ein Import des Rahmens noch auf der Erlaubnisliste steht, darf die Probe daran scheitern; ohne Ausnahme besteht sie mit Ticket 63.
68. **Nuxt UI wird keine Abhängigkeit** (Luis, 24.12.2026). Es bleibt Vorbild für Architektur und Aufbau; der Versuch aus Entscheidung 43 entfällt. · betrifft Plan der Komponenten-Bibliothek
69. ~~**#357 wird als Plan gemergt** (Luis, 24.12.2026). Nach dem Push steht der Pull Request auf „ready“; Luis mergt ihn, sobald `CI grün` steht. Die offenen Gates G2, G3 und G5 hindern das nicht: Ticket 15 hält sie fest und blockiert alles ab Stufe 1. · betrifft Gates, Entscheidung 64~~ · zurückgenommen am 24.12.2026 mit Entscheidung 74
70. **Der Umbau geht an den Autopilot** (Luis, 24.12.2026): „Ziel ist, den Umbau an einen Orchestrator abzugeben“. Tickets vom Typ `task` gehen mit `ready-for-orchestrator` in die Auslöserspalte, zuerst Stufe 0 und die Tickets 02, 03, 04 und 07. Die Tickets 12, 13, 14 und 44 laufen in Sitzungen mit dem Nutzer, die Gates 15 und 39 urteilt er selbst. · betrifft Stufen Geändert mit Entscheidung 75: Es baut eine Orchestrator-Sitzung, nicht der Autopilot.
71. **„Gleich geladen“ erklärt die Ansicht selbst** (Luis, 24.12.2026), in ihren Daten und nur als Kern-Erweiterung. Ein Test hält die Liste auf dem heutigen Stand; jede neue Ausnahme braucht dort eine Zeile und muss das Budget des Einstiegs halten. Nachtrag: Die Liste ist der heutige Stand (Entscheidung 101). · betrifft A9, Ticket 21
72. ~~**Auch ab Stufe 1 baut der Autopilot je Ticket** (Luis, 24.12.2026), nicht eine Sitzung je Stufe mit `implement-feature`. Der Preis ist bekannt: Er holt ein Ticket erst, wenn jeder Blocker geschlossen ist, und die längste Kette ist 17 Tickets tief. Übergeben ist am 24.12.2026 noch nichts: Der Bereich trägt `autopilot: true` erst, wenn Luis es sagt. · betrifft Stufen, Entscheidung 70 Nachtrag (Befund aus dem Code, 24.12.2026): Je Ticket entstehen Worktree, Branch `minimap/<bereich>/<nn-slug>` und ein Draft-PR, der Lauf endet ohne Merge in der Prüfspalte. Ein Folgeticket startet erst, wenn der PR des Blockers gemergt ist und die Datei des Blockers im Hauptordner `resolved` trägt; schließen vor dem Merge schreibt nur in den Worktree und gibt nichts frei. Ab Werk läuft ein Ticket zur selben Zeit (höchstens 4), nach 5 ungemergten Tickets in der Prüfspalte holt der Autopilot nichts Neues, und ein Lauf endet nach 120 Minuten Arbeitszeit (einstellbar bis 1440); die großen Umzüge der Stufe 5 können daran stoßen.~~ · zurückgenommen am 24.12.2026 mit Entscheidung 75
73. ~~**Die PRs der Tickets gehen direkt in `main`** (Luis, 24.12.2026). Im Hauptordner bleibt `main` ausgecheckt; es gibt keinen Stufen-Branch. Das ändert Entscheidung 64: ein Draft-PR je Ticket statt einer je Stufe. Jedes Ticket muss damit für sich mergebar sein und das Verhalten halten (A21). · betrifft Stufen, Entscheidungen 64 und 72~~ · zurückgenommen am 24.12.2026 mit Entscheidung 74
74. **#357 bleibt Draft, und gebaut wird direkt auf ihm** (Luis, 24.12.2026). Der Pull Request wird nicht als Plan gemergt, und es gibt keine eigenen Pull Requests je Stufe oder je Ticket in `main`: Das nimmt die Entscheidungen 69 und 73 zurück und ändert 64. Wie gebaut wird, sagt Entscheidung 75. · betrifft Stufen, Entscheidungen 64, 70 und 72
75. **Eine Orchestrator-Sitzung baut auf #357** (Luis, 24.12.2026), mit `implement-feature`: Sie baut die freien Tickets in Wellen, je Ticket ein Writer im eigenen Worktree (`pr-357/…`), mergt jedes selbst in `feature/app-rahmen-als-huelle` und zählt ein gemergtes Ticket als gebaut für die, die darauf warten. Luis prüft je Lauf. Das nimmt Entscheidung 72 zurück und ändert 70; der Autopilot bekommt nichts, der Bereich trägt kein `autopilot: true`. Ein Lauf endet vor jedem Ticket, das eine Person braucht. Lauf 1: 03, 04, 07, 16 bis 20 und 73 bis 76 (Wellen: erst 03, 04, 07, 16, 73 bis 76, dann 17 und 18, dann 19 und 20). Danach in Sitzungen mit Luis: 12, 13, 14 und das Urteil in 15. Lauf 2: Stufe 1 mit Ticket 02. Lauf 3: Stufe 2. Lauf 4: Stufe 3, danach das Urteil in 39. Lauf 5: Stufe 4. Stufe 5 nach Ticket 44 in mehreren Läufen, einer je Gruppe von Bereichen. Zuletzt die Stufen 6 und 7 mit 62 bis 66, sobald der Entwurf aus Ticket 13 sie freigibt. · betrifft Stufen Geändert mit Entscheidung 76: Die Sitzung baut #357 zusammen mit #369, nach Meilensteinen statt in den Läufen 1 bis 5, und hält nicht mehr als Ganzes vor einem Ticket, das eine Person braucht.
76. **#357 wird zusammen mit #369 (Umbau der Zielarchitektur) in einer Sitzung gebaut** (Luis, 25.12.2026). Beide Branches bleiben. An jedem Meilenstein mergt der Orchestrator `origin/main` in beide und den Branch von #369 in diesen, nie umgekehrt; #369 geht zuerst nach `main`, #357 danach. Ein Ticket, das eine Person braucht (12 bis 15, 39, 44), parkt nur, was an ihm hängt; alles andere läuft weiter. Weil die CI knapp ist, baut die Sitzung in größeren Paketen und pusht je Paket einmal. Ein Umzug der Stufe 5 beginnt je Bereich erst, wenn #369 dort keine Datei der Oberfläche mehr ändert; Ticket 53 folgt app-rahmen/121, Ticket 29 folgt app-rahmen/134. Der Auftrag der Sitzung steht auf dem Branch von #369 in `.scratch/architecture/specs/bauauftrag-umbau-und-rahmen.md` (dort E238 bis E244) mit den Meilensteinen M1 bis M6, den Halten und den geteilten Dateien. · betrifft Stufen, Entscheidungen 74 und 75
77. **Ticket 76 entfällt, Ticket 02 wird hier nicht gebaut** (Luis, 25.12.2026). Ticket 02 (Store `view` nach Aufgabe teilen) ist auf `main` schon gebaut und steht dort in der Prüfspalte (Commit `45709bd52`); mit dem nächsten Merge von `main` gilt seine Fassung von dort, und die Tickets 18 und 25 zählen gegen den geteilten Store. Der Entwurf des Schnitts (Ticket 76) ist damit überholt und zurückgezogen. Der erste Meilenstein baut 03, 04, 07, 16 bis 20 und 73 bis 75. · betrifft Entscheidung 75, Tickets 02, 18, 25, 76
78. **Die vier offenen Klassen aus Ticket 16 sind entschieden** (Luis, 25.12.2026): „ja, übernimm die vier Vorschläge so“. (1) Rahmen ist, was nur Startseite, Einrichtung und Suche nutzen: Store `setup`; Composables `use-start-actions`, `use-start-cards`, `use-start-environments`, `use-start-focus`, `use-start-overviews`, `use-folder-actions`, `use-setup-plan`, `use-setup-run`, `use-app-search`, `use-file-feed`, `use-orphans`, `use-sandbox-changes`, `use-sandbox-removal`, `use-search-sources`, `use-environment-search-sources`, `use-file-source`, `use-recent-search`, `use-text-search`, `use-text-links`. (2) Rahmen ist die Verwaltung der Erweiterungen: `extension-trust`, `plugin-failures`, `user-extension-parts`, `user-extension-status`, `use-plugin-states`, `use-plugin-scopes`, `use-pane-kind-view`, `use-extension-list`. (3) Bei „gemeinsam“ zählt der Inhalt vor der Zahl der Nutzer, wie bei `git-bar` (Entscheidung 57): `git-branch`, `prompt-texts`, `use-pr-messages`, `use-cli-call-messages`, `use-agent-defaults`, `use-offered-models` und `use-row-centers` gehören ihrem Bereich; `FolderSwitcher.vue` → `git-branch` bleibt auf der Erlaubnisliste, beim Bereich Git. (4) Gemeinsam: `use-combobox`. Bereich: `use-investigation` (Arbeitsstände); `AppSearch.vue` → `use-investigation` bleibt auf der Erlaubnisliste dieses Bereichs. Offen (Befund aus dem Code, 25.12.2026): `sandbox`, `recent-items`, `app-commands` und `use-recent-opens` standen im Vorschlag 1, haben aber auch andere Importeure als Startseite, Einrichtung und Suche; sie sind nicht eingetragen und liegen mit Vorschlag in Ticket 16. · betrifft A1, A13, Ticket 16 · die offenen vier entscheidet 79
79. **Die vier offenen Dateien sind Rahmen, und die reinen Module von Suche, Einrichtung, Startseite und Erweiterungen werden mitgeprüft** (Luis, 25.12.2026, „ja“ zu beiden Empfehlungen). (1) Die Stores `sandbox`, `app-commands`, `recent-items` und das Composable `use-recent-opens` sind Rahmen: `sandbox` und `app-commands` nutzt nur der Rahmen, die beiden anderen halten den Verlauf der geöffneten Dinge. (2) `renderer/src/search`, `setup`, `start` und `extensions` gehören zur Zone des Rahmens, nicht mehr zu „neutral“. Ihre heutigen Importe in Bereiche (25) und die der vier Dateien (4) kommen einmalig als Bestand auf die Ausgangslisten, weil sie bisher niemand zählte; danach werden die Listen nur kürzer. Die drei Importe von `use-recent-opens` in Bereiche löst Ticket 61. · betrifft A1, A13, Tickets 16, 17, 18, 61
80. **Eine Zeile aus `main` kommt einmalig auf die Ausgangsliste** (Luis, 25.12.2026, „ist ok“): Der Merge von `main` mit den Autopiloten (#333) bringt `frame/plugin-slots.ts` → `src/shared/workflows/autopilot-template.ts` mit, den Typ der Vorlagen im Behälter `autopilotTemplates`. Ohne das Register aus Stufe 1 lässt er sich nicht lösen, ohne den Typ zu verlieren. Ticket 21 streicht die Zeile. Der zweite neue Import (`SidebarWorkflowList.vue` → `halt.ts`) ist aufgelöst. Sonst gilt weiter: Die Listen werden nur kürzer, auch bei einem Merge von `main`. · betrifft A1, Tickets 17, 21
81. **Vier Abweichungen vom Wortlaut der Tickets aus Stufe 0 sind angenommen** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“ auf „Nimmst du vier kleine Abweichungen vom Wortlaut der Rahmen-Tickets an?“). (1) Die Zone des Rahmens steht in `.fallowrc.frame.jsonc`, nicht in `.fallowrc.jsonc`. (2) Ticket 20 zieht drei von fünf Fachdateien um; `frame/sidebar-activity-rows.ts` holt Ticket 28 nach, `frame/studio-layout.ts` Ticket 66. (3) Ein Tausch innerhalb derselben Liste fällt nur im Diff auf, und sieben Fachdateien stehen auch in Listen anderer Bereiche (nachgezählt auf `6b9e96ab1`; die Frage nannte sechs); ihr Umzug ändert deshalb mehr als eine Liste. (4) Jede Liste nennt in der ersten Zeile ihre genaue Zahl (`Zeilen: <n>`) statt einer Obergrenze. · betrifft A1, A17, Tickets 17, 18, 20, 25, 28, 66
82. **Bis zum Ende der Stufe 1 entsteht eine neue Seite nur als Kern-Erweiterung** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). Sonst wächst der Rahmen, während er kleiner werden soll. Die Listen der Importe bekommen dafür keine neue Zeile. · betrifft A1, Ticket 17, `docs/howto/ansicht-im-hauptbereich.md`
83. **Eine kleine Fensterliste für Teile ohne Umgebung** (Luis, 25.12.2026). Eine zweite Liste `windowParts`, nur für Kern-Erweiterungen, mit drei Plätzen: Überlagerung, Titelzeile, Mitläufer. Heute nutzen sie `whiteboard` und `accounts`. Das Whiteboard bleibt eine Kern-Erweiterung und braucht keine Ausnahme von Entscheidung 19. Verworfen: das Whiteboard zum Rahmen zählen; eine benannte Ausnahme. · betrifft A1, A2, Entscheidungen 28, 35 und 40, Tickets 41, 58, 59
84. **Die Teile der Einrichtung werden allgemeine Bausteine** (Luis, 25.12.2026). `WorkflowDialog.vue` und `StartSessionToggle.vue` ziehen nach `ui/`, `ProviderSegment.vue` nach `setup/`, die Regel, ob ein Anbieter bereit ist, wird ein gemeinsames Modul. Die Session danach startet ein Befehl der Erweiterung `board`. Verworfen: die Einrichtung als Erweiterung; eigene Kopien. · betrifft A1, Ticket 64
85. **Statuswort und Statusfarbe gehören dem Rahmen; Sandbox-Regeln, Prüfung der Anbieter und Git-Prüfung sind neutral** (Luis, 25.12.2026). Der Rahmen zeichnet das Statuswort nach Entscheidung 65 ohnehin. Eine benannte Ausnahme von Entscheidung 78 („Inhalt vor Zahl der Nutzer“). Verworfen: fertige Wörter aus dem Hauptprozess. · betrifft A1, A13, Entscheidungen 65 und 78, Ticket 64
86. **`FileGlyph.vue` zieht nach `ui/`, `visibleName` nach `util/`** (Luis, 25.12.2026). Verworfen: Trefferzeilen als Beitrag des Explorers. · betrifft A1, Ticket 65
87. **Die drei Diff-Komponenten bleiben in `ui/`** (Luis, 25.12.2026); Faltregel und Zeilentyp ziehen zu ihnen. Verworfen: Umzug zu Git, weil fünf andere Bereiche und die Handyseite sie nutzen. · betrifft A1, Ticket 65
88. **Nur die neuen Fähigkeiten bleiben Nutzer-Erweiterungen verschlossen** (Luis, 25.12.2026). Was dieser Umbau anlegt, bietet nur der Kern an (`OFFERED_BY: 'core'`). Die fünf bestehenden mit `'any'` (`message-delivery`, `agent-directory`, `worktree-view`, `visual-check`, `design-studio.tabs`) bleiben offen. Das stellt den Wortlaut von A20 und Entscheidung 54 klar. · betrifft A7, A20, Entscheidung 54, Tickets 62 und 79 bis 82
89. **Eine geladene Ansicht erscheint in höchstens 100 ms** (Luis, 25.12.2026), beim Zeigen und beim Umhängen zwischen Regionen. Die Zahl ist gesetzt, nicht gemessen; ob die App sie heute einhält, ist unbekannt. Verworfen: höchstens 10 % langsamer als vor der Stufe; nur die gleiche Instanz prüfen. Dass Umhängen nicht neu aufbaut, verlangt A15 unabhängig davon. Messweise (Vorschlag der Sitzung, noch nicht entschieden): vom Auslösen bis zum ersten gezeichneten Bild, Ansicht schon geladen, in der echten App mit `npm run live`, ohne Sperre in der CI. Nachtrag: Die Messweise steht in Entscheidung 109. · betrifft A9, A15, Tickets 22 und 39
90. **Der Entwurf aus Ticket 13 ist angenommen, mit sechs Wegen für Importe ohne Art von Beitrag** (Luis, 25.12.2026, „ok“). Damit gilt auch der Weg je Import aus [Importe ohne klare Stufe](../research/importe-ohne-stufe.md); das Urteil zu G5 steht noch aus (Ticket 15). (1) Eine Ansicht nennt in `describe` den Ordner, in dem neue Arbeit startet (`folder`). (2) Eine Seite nennt in ihren Daten die Breite der Leisten (`sidebars`). (3) Der Prüf-Chat wird eine Ansicht der rechten Leiste, die den gemerkten Inhalt nur vorübergehend verdeckt. (4) Der Hinweis „wird beendet“ trägt sein Wort selbst. (5) Den Branch in der Titelzeile liefert Git über die Fähigkeit `checkout-branch`, nur für den Kern. (6) Der Sprung aus der Suche zu „Harness-Details“ läuft über `navigate`. · betrifft A1, A2, A7, A11, Tickets 36, 43, 52, 60, 66
91. **Ticket 21 nennt die Zahl der Liste, nicht mehr `LINES`** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). Das letzte Kriterium zu Entscheidung 80 verlangt: Die Zahl in der ersten Zeile von `scripts/quality/app-frame/imports/workflows.txt` sinkt um eins. `LINES` gibt es seit der Zahl je Liste nicht mehr; die Bedeutung bleibt gleich. · betrifft Ticket 21, Entscheidung 80
92. **Zwei erwartete Texte in `check-push.test.ts` sind eine einmalige Ausnahme** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). `tests/unit/scripts/check-push.test.ts` erwartet den neuen Namen des Schritts „Regeltests (…)“, der jetzt auch „App-Rahmen“ enthält, weil die Prüfung strenger wurde. Die App verhält sich wie vorher. Sonst gilt die Testregel unverändert. · betrifft A21, Entscheidung 55, Ticket 17
93. **Im Stapel des Fensters steht auch der leise Vorschlag eines Agenten** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). Pull Request #351 hat ihn dorthin gebracht, und er kommt aus demselben Bereich wie die Freigabe-Anfragen. Weiter nur für Kern-Erweiterungen. · betrifft A2, Entscheidung 66, Ticket 72
94. **Kriterien sagen „jede Art aus `define.ts`“ statt einer festen Zahl** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). Die Zahl der Arten von Beiträgen ändert sich mit `main`; gezählt wird beim Bau. · betrifft A7, Tickets 13 und 62
95. **Tickets dürfen Ausnahmen von der Testregel nennen, je Zeile** (Luis, 25.12.2026). Ein Ticket nennt Datei, Zeile und Grund; sonst bleibt jede `expect(`-Zeile gesperrt. So steht es in der Quelle der Regel (`.scratch/erweiterungen/spec.md`, Punkt 9). Verworfen: die Regel streng lassen und A10 kürzen. · betrifft A10, A21, Entscheidung 55, Tickets 27, 29 und 48
96. **Felder und rechte Leiste kommen vor linker Leiste, Explorer und Kosten** (Luis, 25.12.2026). „Weiter oder parken“ fällt, sobald Register, Vertrag, Felder, rechte Leiste und die Probe stehen. Grund: Alle neun Rahmendateien des Ausgangswerts hängen an Feld und rechter Leiste. Das ändert den Zeitpunkt aus Entscheidung 41. · betrifft Umfang, A14, Stufen 1 bis 3, Tickets 26 bis 39
97. **Umgebung, Einstellungen, Dialoge und Hinweise sind gemeinsame Dienste** (Luis, 25.12.2026). Bereiche dürfen die Stores `environment`, `settings`, `dialogs` und `notices` weiter direkt nutzen. Gesperrt bleibt, was die Hülle steuert: Fokus, Esc, Verlauf, Tabs, Anordnung. Das begrenzt Entscheidung 53. Verworfen: alles über die schmale API. · betrifft A13, A17, Ticket 25
98. **Zurück auf eine ältere App geht ohne Verlust nur für heutige Inhalte** (Luis, 25.12.2026). Ein Tab mit einer neuen Art von Inhalt kann dort wegfallen; Dateien und Sessions sind nie betroffen. ADR und Plan nennen diese Grenze. Verworfen: eine zweite, für ältere Fassungen lesbare Form. · betrifft A10, ADR 0060
99. **„Weiter“ hat feste Schwellen und eine fremde Probe** (Luis, 25.12.2026). Weiter nur, wenn alle fünf gelten: Die Probe ändert 0 Dateien des Rahmens; ein frischer Agent baut allein nach Anleitung eine zweite, vorher unbekannte Ansicht und ändert dort auch 0; geladene Ansichten sind in 100 ms da; das Budget des Einstiegs hält; keine Liste wurde länger. Sonst ist Parken die Vorgabe. Es entscheidet der Nutzer. · betrifft A14, Hypothese, Tickets 38 und 39
100. **Beim Parken geht das Gebaute nach `main`** (Luis, 25.12.2026), wenn alle Prüfungen grün sind; nur die übrigen Tickets werden zurückgestellt. Der alte Weg bleibt daneben bestehen. Verworfen: nur Stufe 0 mergen. · betrifft Umfang, Ticket 39
101. **Was heute sofort geladen ist, bleibt es** (Luis, 25.12.2026): neben Terminal und Shell die Vorschau, die Leseansicht, Archiv, Beendete, Einstellungen mit ihrer Navigation, Explorer, Session-Liste und Arbeitsstände. Ein Test hält die Liste; neue Ansichten laden erst beim Zeigen. Das berichtigt die Liste im Entwurf. · betrifft A6, A9, Entscheidung 71, Tickets 21 und 22
102. **Bis zum Umzug besitzt der heutige Weg das Terminal** (Luis, 25.12.2026). Bis Ticket 48 baut nur `EnvironmentTerminals.vue` Terminals auf; Felder und rechte Leiste melden ihr nur den Platz. Ein Test prüft, dass es nie zwei sind. Verworfen: das Terminal vor „weiter oder parken“ umziehen. · betrifft A15, Tickets 35, 36 und 48
103. **Die Rückfrage beantwortet der Bereich, nicht die gezeigte Komponente** (Luis, 25.12.2026, „ja“ zu den Vorschlägen 1 bis 8; das gilt auch für 104 bis 110). Sie gilt für jeden Inhalt, auch für einen, den gerade niemand zeichnet, beim Schließen, beim Ersetzen einer Seite im selben Tab, beim Schließen des Fensters und beim Beenden. Mehrere offene Dateien ergeben wie heute eine Frage. · betrifft A16, Tickets 23, 51
104. **Gemerkte Tabs gehören in den Umfang** (Luis, 25.12.2026). `src/shared/contract/stored-tabs.ts` und `src/renderer/src/frame/tab-memory.ts` werden offen; Angaben einer Seite, die niemand kennt, bleiben erhalten. · betrifft A10, Umfang, Tickets 27, 34
105. **Jede Ansicht sagt, ob und unter welchem Namen sie gemerkt wird** (Luis, 25.12.2026). Zwei Ansichten dürfen nicht denselben Inhalt als ihren einzigen führen, etwa Terminal und Leseansicht derselben Session. · betrifft A3, A10, A15, Tickets 21, 23, 34
106. **Zwei weitere Gründe für einen Ausfall: „Art unbekannt“ und „Angaben ungültig“** (Luis, 25.12.2026), beide ohne „Erneut versuchen“. Fällt eine Ansicht aus, endet dadurch nie ein Prozess. · betrifft A18, Tickets 22, 24, 34
107. **Öffnen führt zum bestehenden Platz; melden sich mehrere zugleich, gilt rechte Leiste vor Feld vor Kachel** (Luis, 25.12.2026). Nachtrag: Öffnen aus der rechten Leiste bleibt wie heute (Entscheidung 112). · betrifft A15, Ticket 23
108. **Nutzer-Erweiterungen bekommen Ansichten und Ersetzen erst mit ihrem eigenen Plan** (Luis, 25.12.2026). Nennt ein Manifest `views`, `replaces` oder einen Behälter nur für den Kern, wird es mit Grund abgelehnt, nicht still gekürzt. Die Übersetzung aus A20 prüft nur der Unit-Test. · betrifft A20, Tickets 21, 30, 41, 72
109. **Gemessen werden die 100 ms in der echten App** (Luis, 25.12.2026): vom Auslösen bis zum ersten gezeichneten Bild, Ansicht schon geladen, zehn Läufe auf demselben Rechner, es zählt der Median. Der heutige Wert wird vor dem Umbau gemessen. Das entscheidet die offene Messweise aus Entscheidung 89. · betrifft A9, Tickets 22, 39
110. **Eine Pfadliste für Ausgangs- und Zielwert, dazu Commits je Woche als Messgröße** (Luis, 25.12.2026). Zu starke Sätze im Plan und im ADR 0060 werden berichtigt. · betrifft Ziel, A14, Tickets 33, 38
111. **Zwei Ergänzungen der Sitzung am Entwurf gelten** (Luis, 25.12.2026, „beide Ergänzungen passen so“). Stores und reine Module eines Bereichs erreichen die schmale API über `src/renderer/src/frame/frame-api.ts`. „Alles einklappen“ und „Neu“ gehören zur jeweiligen Ansicht, „Im Explorer zeigen“ wird ein Befehl der Erweiterung `explorer`, die Reiter des Studios rechts werden eine Ansicht des Studios. Nachtrag: Reine Module dürfen keinen Store importieren; Stores bekommen die API darum über `stores/frame-api.ts`, reine Module als Argument. · betrifft A8, A17, Tickets 25, 28, 36
112. **Öffnen holt einen Inhalt aus der rechten Leiste, wie heute** (Luis, 25.12.2026, „ok“; das gilt auch für 113 bis 118). Berichtigt Entscheidung 107: Die Rangfolge rechte Leiste vor Feld vor Kachel gilt nur, wenn mehrere Plätze zugleich denselben Inhalt zeigen wollen. · betrifft A6, A15, Tickets 23, 36
113. **Erst alle Antworten, dann wirken sie** (Luis, 25.12.2026). Speichern und Verwerfen laufen erst, wenn jede Rückfrage beantwortet ist. Nachtrag: Stilles Sichern ohne Rückfrage darf sofort laufen (Entscheidung 119). Beim Fensterschluss bleiben Widerruf bei neuer Eingabe und die Frage nach Entwürfen ohne offenen Tab. · betrifft A16, Tickets 23, 51
114. **Jede Ansicht sagt, ob ihr Inhalt noch gilt** (Luis, 25.12.2026): neue Angaben, weg oder lädt noch. „Weg“ schließt das Feld wie heute; meldet niemand die Art an, bleibt es erhalten. · betrifft A10, Tickets 34, 36
115. **Heutige Arten bleiben streng geprüft** (Luis, 25.12.2026). Offen wird das Schema nur für Arten, die der Hauptprozess nicht kennt. · betrifft A10, Tickets 34, 36
116. **Die Testregel gilt auch für Eingaben, und spätere Ausnahmen bestätigt der Nutzer** (Luis, 25.12.2026). Ergänzt Entscheidung 95; die Tickets 28, 29, 34, 36, 79 und 80 nennen ihre Testdateien. · betrifft A21, Tickets 27 bis 29, 34, 36, 48, 79, 80
117. **Vor Ticket 25 hat jeder übrige Import in einen Rahmen-Store einen Weg** (Luis, 25.12.2026), in [einer Tabelle](../research/wege-rahmen-stores.md). · betrifft A17, Ticket 25
118. **Importe von `plugin-slots` dürfen bis Stufe 6 bleiben** (Luis, 25.12.2026), weil ihr Ersatz erst dort entsteht. Bereiche ohne Umzugsticket baut das neue Ticket 84 um; Ticket 63 prüft, dass die Liste leer ist. · betrifft A17, Tickets 45 bis 60, 62, 63, 84
119. **Still sichern darf ein Bereich sofort** (Luis, 25.12.2026, „ok“; das gilt auch für 120). Dabei geht nichts verloren. Nur was der Nutzer in einer Rückfrage wählt, wartet, bis alle Antworten feststehen. Der Wechsel des Workspace ist ein eigener Anlass. Beim Beenden verschwindet Verworfenes erst mit dem Ende des Fensters. Ergänzt Entscheidung 113. · betrifft A16, Tickets 23, 51
120. **Die schmale API bekommt die fehlenden Formen aus der Stichprobe** (Luis, 25.12.2026): ein leeres Feld füllen, am äußeren Rand oder ohne Aktivieren öffnen, einen Workspace öffnen, den vorigen Eintrag lesen (Zurück-Link der Kosten). Ein Inhalt mit Ungespeichertem schließt nie von selbst. · betrifft A10, A17, Tickets 25, 32, 34, 36
121. **Die Frage beim Wechsel des Tabs fällt je Bereich erst mit seinem Umzug weg** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“). Gefragt war: „Dein Plan sagt, ein Wechsel des Tabs fragt nie nach. Heute fragen dabei Workflows, Whiteboard und Design-Studio, wenn etwas ungespeichert ist. Soll die Frage je Bereich erst wegfallen, wenn er umgezogen ist und seine Entwürfe selbst behält?“ Angenommen: „Ja. Bis dahin fragt Minimap dort wie heute. Danach behält jeder Workflow seinen eigenen Entwurf, und nichts geht verloren.“ Ergänzt A16. · betrifft A16, Tickets 23, 50
122. **Der Import der Vorlagen der Autopiloten darf bis Ticket 62 bleiben** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Ticket 62 streicht sie dann, Ticket 21 wird ohne diesen Punkt fertig.“ Trägt schon vorher ein Weg ohne den Import, gilt er. Ergänzt die Entscheidungen 80 und 91. · betrifft Tickets 21, 62
123. **`quiet` gehört in den Vertrag von `navigate`** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Ohne sie verlöre der neue Rahmen ein Verhalten, das es im Hauptprojekt schon gibt.“ Zeigt ein Agent eine Stelle, wechselt Minimap leise dorthin, ohne den Fokus zu nehmen. · betrifft A17, Ticket 25
124. **In der Reihenfolge des Ribbons nennt der Rahmen keinen Bereich mehr beim Namen** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Sonst muss für jeden neuen Bereich mit eigenem Platz weiter der Rahmen geändert werden.“ · betrifft A2, A14, Ticket 28
125. **Beim Abschalten einer Erweiterung fragt Minimap wie heute** (Luis, 25.12.2026, „ja“ auf den Vorschlag der Sitzung; das gilt auch für 126 bis 128). Das Abschalten ist ein eigener Anlass, `extension-off`: Eine Canvas fragt dort „Speichern, Verwerfen, Abbrechen“, statt still zu sichern. `workspace` gilt auch für Zurück und Vor zu einem Workspace. Ergänzt Entscheidung 119. · betrifft A6, A16, Ticket 23
126. **Der Import der Releases kommt einmalig auf die Ausgangsliste** (Luis, 25.12.2026): Mit #284 importiert `composables/use-page-exists.ts` (Rahmen) `stores/releases.ts`. Wer `main` mergt, trägt die Zeile ein und hebt die Zahl der Liste um eins. Ticket 27 streicht sie, weil die Seite dann über `resolve` antwortet. Sonst werden die Listen weiter nur kürzer (Entscheidung 80). · betrifft A1, Tickets 17, 27
127. **Beim Scharfstellen kommen die Importe aus `main` einmalig auf die Listen** (Luis, 25.12.2026): Manche lassen sich erst in den Stufen 5 und 6 lösen. Aufgenommen wird nur, was mit einem Merge von `main` kam und in keinen der vier Dienste geht; Ticket 25 nennt jede Zeile. Danach werden die Listen nur noch kürzer. · betrifft A17, Tickets 18, 25
128. **Die schmale API bekommt ein leises „Zurück“ und `onCommit`** (Luis, 25.12.2026): `back` nimmt `quiet` und sagt, ob der Schritt gelang; `onCommit` läuft, sobald ein Wechsel steht. Vor einem leisen Wechsel sieht der Aufrufer alle Inhalte, damit kein Terminal angehängt und keine Nachricht abgeschickt wird. Der Verlauf selbst bleibt verschlossen. Ergänzt Entscheidung 123. · betrifft A17, Tickets 25, 49, 55
129. **Die Ausnahme aus Entscheidung 126 wird nicht eingetragen** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Der strengere Weg ist schon gebaut, und das Verhalten ist laut Review gleich.“ Der Import der Releases ist beim Merge von #284 gelöst, die Liste bleibt bei 357, das Kriterium dazu in Ticket 27 entfällt. Ersetzt die Ausnahme aus Entscheidung 126; die Listen werden weiter nur kürzer. · betrifft A1, Tickets 17, 27
130. **Eine Dateiansicht meldet der Vorschau ihren Stand** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Ja, als zusätzliche Meldung im Vertrag der Ansichten. Die Vorschau verhält sich dann wie heute.“ Eine Ansicht mit `files` meldet einen der sechs heutigen Stände `loading`, `edit`, `readOnly`, `invalidAtStart`, `tooLarge` und `unavailable`. · betrifft A3, A6, Ticket 35
131. **Minimap unterscheidet gleiche Namen einer Erweiterung selbst** (Luis, 25.12.2026, im Leitstand: „Empfehlung angenommen“): „Ja. Die Seite behält ihren Namen, die anderen zwei bekommen intern einen festen Zusatz.“ Gemeint sind Seite, Ribbon-Bereich und Dateiansicht aus einem Manifest. Bestehende Manifeste laufen weiter, gemerkte Tabs bleiben gültig. · betrifft A3, A20, Tickets 27, 28, 35

## Stufen

Reihenfolge (Entscheidung 96): 0, 1, 3, dann „weiter oder parken“ (Ticket 39), dann 2, 4, 5, 6, 7. Die Nummern bleiben Namen, weil Tickets und der Bauauftrag sie nennen. Aus Stufe 1 rückt Ticket 27 (Seiten) hinter die Entscheidung.

Geschnitten am 24.12.2026 in die Tickets 12 bis 66 und 72 unter `issues/` (Entscheidungen 58 bis 60, nachgeführt mit 62 bis 67), bei offenen Gates G2, G3 und G5. Entwurf, ADR und Gate-Urteil (13 bis 15) blockieren alles ab Stufe 1; die Entscheidung „weiter oder parken“ (39) blockiert Ticket 27 und die Stufen 2 und 4 bis 7.

Tickets je Stufe: Vorarbeit 12 bis 15 und 76 (Schnitt des Stores `view`, vor Ticket 02) · Stufe 0: 16 bis 20 · Stufe 1: 21 bis 27 · Stufe 2: 28 bis 33 · Stufe 3: 34 bis 39 und 83 · Stufe 4: 40 bis 43 und 72 · Stufe 5: 44 bis 61 und 84 · Stufe 6: 62 und 79 bis 82 · Stufe 7: 63 · Importe ohne Stufe: 64 bis 66. Die Anmeldung der Ansichten folgt Entscheidung 58: Die Spalte „Inhalt“ nennt für Stufe 5 nur noch den Rest je Bereich. Gebaut wird direkt auf #357 (Entscheidung 74), von einer Orchestrator-Sitzung (Entscheidung 75), seit Entscheidung 76 zusammen mit #369 und nach Meilensteinen.

| Stufe | Inhalt | Anforderungen | Hängt an |
| --- | --- | --- | --- |
| 0 | Grenze messen und einfrieren: Liste für Rahmen und gemeinsam (A13); Zone für den Rahmen mit Erlaubnisliste der heutigen Importe; Liste der Dateien, die den Store `view` importieren; alle Listen dürfen nur schrumpfen | A1, A13, A17 | – |
| 1 | Ansichtsregister, `ViewHost`, Ansichts-Vertrag und die schmale API des Rahmens; vor dem Einfrieren der Versuch mit dem Terminal über Kachel, Feld und rechte Leiste (Entscheidung 37); Ausfall einer Ansicht; nach „weiter“ (Ticket 27): `MainPages.vue` liest nur noch das Register | A3, A8, A9, A15, A16, A17, A18, A20 | oberflaechen-architektur/02, /04 |
| 2 | Nach „weiter“: Linke Leiste und Ribbon aus dem Register; Explorer und Kosten als feste Kern-Erweiterungen; Probe-Erweiterung mit Ribbon-Bereich und Ersetzung der Seite Kosten | A4, A5, A6, A8, A10, A14, A21 | Stufe 1, Ticket 39 |
| 3 | Inhalte der Felder und der gewählte Inhalt der rechten Leiste aus dem Register; `Content` wird offen; die Probe-Erweiterung bekommt ihre Ansicht in Feld und rechter Leiste; eine zweite Ansicht von einem frischen Agenten; danach die Entscheidung „weiter oder parken“ an festen Schwellen (Entscheidungen 21, 41, 96, 99 und 100) | A3, A6, A8, A10, A14, A15, A16, A21 | Stufe 1, oberflaechen-architektur/03 |
| 4 | Statusleiste und Titelzeile aus Beiträgen (Entscheidung 36); Quellen der Suche als Beitrag der Bereiche; ein Wirt des Rahmens für Dialoge, Hinweise und Fehler (Entscheidung 63); der Stapel des Fensters aus Beiträgen (Entscheidung 66) | A2, A4, A22 | Stufe 1 |
| 5 | Übrige Kernbereiche umziehen: Sessions und Workspace, Terminal, Board, Workflows, Arbeitsstände, Projektkarte, Einstellungen und die übrigen Erweiterungen der „Einteilung“; vorher das Ticket zu den Invarianten der Sessions (Entscheidung 26); ohne Umstellung auf Basis-Komponenten (Entscheidung 62); jeder Umzug endet mit der Probe „Entfernen“ (Entscheidung 67) | A4, A11, A17 | Stufen 2 bis 4 |
| 6 | Behälter nach Maß in Fähigkeiten der Bereiche | A7 | Stufe 5 |
| 7 | Rezepte und `docs/architecture.md` nachführen; Erlaubnisliste aus Stufe 0 ist leer | A1, A12 | Stufe 6 |

Berührte Arbeit: #289 (Erweiterungs-Architektur, gemergt am 21.12.2026), #305 (Core Plugin Isolation, gemergt am 22.12.2026) und #277 (Tabs im Hauptbereich, gemergt am 23.12.2026) liegen in `main` und in der Basis dieses Plans. Stufe 1 wartet auf keinen von ihnen.

## Gates

Profil `komplex`, Einstieg in der Phase `loesung`; beides vom Nutzer bestätigt am 24.12.2026.

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-24 | erfüllt | Luis85 | `review-plan problem`: Der Befund ist nachgezählt und trägt ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24.md)) |
| G2 | 2026-12-24 | offen | – | `review-plan problem`: nicht erfüllt, zwei P0 und drei P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24.md)); beantwortet mit den Entscheidungen 10 bis 12 und 21 und dem Abschnitt „Verworfen“; die Größe je Stufe fehlt noch. Zweite Prüfung auf `7616f25fd`: weiter nicht erfüllt, zwei P0 und fünf P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24-2.md)): Die Ergebniszeile des Ziels ist schon heute 0, und die Terminal-Probe ist in Stufe 2 nicht entscheidbar. Die zwei P0 sind mit den Entscheidungen 37 und 38 beantwortet, `problem` 5 mit 33; der Ausgangswert für A14 steht unter „Ziel“, `problem` 3 beantwortet Entscheidung 48; `problem` 4, 6 und 7 beantwortet die Nachzählung ([Bericht](../research/nachzaehlung-rahmen-plan.md)): Zählung nach der „Einteilung“ und Größe je Stufe liegen vor, für die vier Seiten ist kein Grund belegt. Die dritte Prüfung und das Urteil sind Ticket 15 (Entscheidung 59) |
| G2 | 2026-12-25 | erfüllt, mit Auflage | Luis85 | „weiter so, passt soweit“ auf den Vorschlag der Sitzung. Dritte Prüfung auf `9778abb16`: kein P0, fünf P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-25.md)). Auflage: Vor Stufe 1 sind Reihenfolge, Schwellen fürs Parken und die Zahlen im Abschnitt „Ziel“ geklärt |
| G3 | 2026-12-24 | offen | – | `review-plan anforderungen`: nicht erfüllt, zwei P0 und sieben P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24.md)); beantwortet mit den Entscheidungen 8, 9 und 13 bis 31 und den Anforderungen A15 bis A21. Zweite Prüfung auf `7616f25fd`: weiter nicht erfüllt, drei P0 und zehn P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24-2.md)): Das Kriterium aus A13 entscheidet Stores und Composables nicht, A6 steht an Titelzeile, Statusleiste und den schaltbaren Zeilen gegen A1 und A2, und die Zeilen der Erweiterungen stehen nicht fest. Die drei P0 sind mit den Entscheidungen 34 bis 36 und 39 beantwortet, `anforderungen` 8 mit 33; die neun P1 sind mit den Entscheidungen 49 bis 57 beantwortet, `anforderungen` 12 (Stufen gegen Importe) mit den Entscheidungen 58 und 60; die Listen der Ausnahmen vom Ordner (`anforderungen` 4) entstehen in den Tickets 16 und 17. Die dritte Prüfung und das Urteil sind Ticket 15 (Entscheidung 59) |
| G3 | 2026-12-25 | nicht erfüllt | Luis85 | „weiter so, passt soweit“ auf den Vorschlag der Sitzung. Dritte Prüfung auf `9778abb16`: ein P0 (A21 gegen A10), fünf P1 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-25.md)). Nach dem Nachziehen wird kurz neu geprüft |
| G3 | 2026-12-25 | erfüllt, mit Auflage | Luis85 | „ok“ auf den Vorschlag der Sitzung. Nachprüfung auf `2de02e42a`: kein P0, vier P1 ([Bericht](../../../docs/review/nachpruefung-app-rahmen-als-huelle-2026-12-25.md)). Auflage: Die sieben P1 der Nachprüfung sind mit den Entscheidungen 112 bis 118 im Plan und in den Tickets eingetragen |
| G4 | 2026-12-24 | erfüllt | Luis85 | Der Clickdummy von Einstellungen › Erweiterungen liegt vor ([README](../prototype/feste-erweiterungen/README.md)): heute, Zeilen, Gruppe, eingeklappte Gruppe, in beiden Sprachen und mit Tastatur. Gewählt ist die eingeklappte Gruppe „Immer an“ (Entscheidung 32) mit 16 Zeilen (Entscheidungen 34, 35 und 56; beim Urteil waren es 15, Konten kam danach dazu). „Fenster“ und „Einrichtung“ entfallen, eine fehlgeschlagene feste Erweiterung öffnet die Gruppe (Entscheidungen 46 und 47) |
| G5 | 2026-12-24 | offen | – | Abschnitt „Entwurf“; der Entwurf je Art von Beitrag ist Ticket 13, das ADR Ticket 14, `review-quality-attributes plan` und das Urteil Ticket 15 (Entscheidung 59) |
| G5 | 2026-12-25 | nicht erfüllt | Luis85 | „weiter so, passt soweit“ auf den Vorschlag der Sitzung. `review-quality-attributes plan` auf `9778abb16`: kein P0, acht P1 ([Bericht](../../../docs/review/qualitaet-app-rahmen-als-huelle-2026-12-25.md)). Nach dem Nachziehen wird kurz neu geprüft |
| G5 | 2026-12-25 | nicht erfüllt | Luis85 | „ok“ auf den Vorschlag der Sitzung. Nachprüfung auf `2de02e42a`: kein P0, vier P1 ([Bericht](../../../docs/review/nachpruefung-app-rahmen-als-huelle-2026-12-25.md)). Beantwortet mit den Entscheidungen 113 bis 117; ein frischer Prüfer sieht diese vier noch einmal an |
| G5 | 2026-12-25 | erfüllt, mit Auflage | Luis85 | „ok“ auf den Vorschlag der Sitzung. Zweite Nachprüfung auf `c4557de83`: kein P0, ein P1 ([Bericht](../../../docs/review/nachpruefung-g5-app-rahmen-als-huelle-2026-12-25.md)). Auflage: Die Regel zum stillen Sichern und die sechs kleineren Punkte sind im Plan und in den Tickets eingetragen (Entscheidungen 119 und 120) |

## Offene Fragen

### Anliegen vom 24.12.2026: der Rahmen als Komponenten-Bibliothek

Drei Anliegen von Luis, nach der Runde zu den P0 genannt und noch nicht in Anforderungen übersetzt:

1. „Das neue Frontend muss Modals, Dialoge, Notices, Errors, Alerts, etc. Kapseln und den Plugins als Komponente zur Verfügung stellen. Ziel ist, dass der App-Rahmen alles zur Verfügung stellt um die App einfach erweitern zu können und sich im styleguide zu bewegen, wir Standard Komponenten so gut und oft es geht wiedervewenden können. Ich sehe den App-Rahmen als eine Art Framework/Komponenten-Bibliothek, die es ermöglicht eine Enterprise-Software herzustellen.“
2. „Ich würde mich gerne an NuxtUI orientieren um hier klare Trennungen zwischen Komponenten und Plugins zu ermöglichen.“
3. „Im gleiche Zuge möchte ich auch die bisherigen verwendeten Komponenten konsolidieren und soviele Basis Komponenten wie möglich abstrahieren“

Stand heute, gezählt auf `5407e1901` mit `grep` (Größenordnung, nicht geprüft je Treffer):

- `components/ui/` hält 12 Komponenten. Genutzt außerhalb des Ordners: `AppIcon` in 289 Dateien, `ModalDialog` in 109, `LoadingNotice` in 37, `ContextMenu` in 15, `ErrorDetails` in 7, `SwitchButton` und `StatusParts` in je 2.
- Eine Basis-Komponente für Knopf, Feld, Hinweis oder Fehler gibt es nicht. Ihr Aussehen kommt aus globalem CSS (`styles/buttons.css`, `dialogs.css`, `fields.css`, `forms.css`, `tokens.css`). 922 von 1491 `.vue`-Dateien unter `components/` schreiben `<button` selbst, 493 ein `role="alert"` oder `role="status"`, 53 eine Klasse für Hinweis oder Banner; ein rohes `<dialog>` außerhalb von `ui/` gibt es nicht. Die Bestandsaufnahme je Muster steht im Plan der Bibliothek.
- Hinweise laufen über `stores/notices.ts` mit einer geschlossenen Menge fachlicher Arten (`window`, `stop`, `ticket`, `board`, `link-failed`); der Store importiert Typen der Sessions. Dialoge laufen über `stores/dialogs.ts` und 50 Dateien in `components/dialogs/`.
- `packages/extension-api` gibt keine Komponente heraus. Das Projekt hat keine UI-Bibliothek und kein Tailwind als Abhängigkeit.
- Dieser Plan schließt „neue Gestaltung“ aus und führt `ui/` als Teil des Rahmens, ohne es zur Host-API zu zählen.

- Nutzer-Erweiterungen zeichnen mit der Vue-Instanz der App: `vue`, `pinia` und `@minimap/extension-api` kommen vom Host (Q14, `packages/extension-api/template/vite.config.ts`). Komponenten ließen sich also über dieses Paket herausgeben.
- `DESIGN.md` legt Farben, Abstände, Radien und Regeln fest, darunter: Farbe ist Zustand, das Wort steht neben der Farbe, höchstens ein primärer Knopf je Ansicht, keine Schatten.

Nuxt UI nach seiner Dokumentation (ui.nuxt.com, gelesen am 24.12.2026):

- Version 4, MIT; die früheren Pro-Komponenten sind enthalten. Über 125 Komponenten in den Gruppen Layout, Element, Form, Data, Navigation, Overlay, Page, Dashboard und weiteren.
- Läuft ohne Nuxt in Vue mit Vite: Vite-Plugin `@nuxt/ui/vite`, `app.use(ui)`, die Wurzel in `<UApp>`. Für Electron nennt die Dokumentation `router: false`.
- Der Installationsbefehl verlangt Tailwind CSS (Syntax der Version 4). Gebaut ist es auf Reka UI und Tailwind Variants; das Plugin bringt automatische Importe mit. `theme.unstyled` nimmt die Klassen des Themes weg, Tailwind bleibt nötig.
- Muster: `UApp` als ein Wirt für Toasts, Tooltips und programmatische Überlagerungen; `useOverlay().create(Komponente).open(props)` gibt ein Promise mit dem Ergebnis; `useToast().add({ title, color, actions })`; Komponenten mit den Props `color`, `variant`, `size` und benannten Slots; semantische Farben (`primary`, `success`, `warning`, `error`, `neutral`).
- Nicht belegt: Zahlen zur Größe des Bündels. Ohne `experimental.componentDetection` erzeugt das Plugin das Theme-CSS für jede Komponente.

Beantwortet mit den Entscheidungen 42 bis 45 und A22: eigener Plan, Nuxt UI zuerst als Vorbild, Umstellung je Bereich in Stufe 5, Herausgabe über `@minimap/extension-api`. Der Plan der Bibliothek ist angelegt: [Komponenten-Bibliothek des Rahmens](komponenten-bibliothek.md).

Die zweite Prüfung vom 24.12.2026 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24-2.md)) nennt 5 Befunde P0, 15 P1 und 2 P2 und wertet alle 14 Befunde der ersten als „teilweise“ beantwortet. Die fünf P0 sind mit den Entscheidungen 34 bis 39 beantwortet, `problem` 5 und `anforderungen` 8 mit Entscheidung 33. Offen aus dieser Prüfung:

- Die Liste aus A13 liegt als Entwurf vor ([Zuordnung](../research/zuordnung-stores-composables.md), automatisch erhoben, Klassen ungeprüft): Der Rahmen importiert 41 Stores und 43 Composables. Nach dem Kriterium aus Entscheidung 39 sind 16 Stores Rahmen, 19 gehören einem Bereich (Sessions 6, Board 6, Workflows 2, je 1 Terminal, Explorer, Whiteboard, Agentenzugriff, Import), 6 waren unklar; von den Composables sind 32 Rahmen, 3 gemeinsam, 2 Bereich, 6 waren unklar. Die 12 unklaren ordnet Entscheidung 57 zu. Offen bleibt: 5 Stores und 9 Composables, die als Rahmen gelten, importieren selbst Bereiche (etwa `view`, `dialogs`, `notices`, `right-sidebar`). `use-environment-followers` zieht 36 Stores nach, von denen 26 in der Liste fehlen. Der Ausgangswert für A14 steht unter „Ziel“.
- Nachzählung vom 24.12.2026 zu `problem` 4, 6, 7 und `anforderungen` 4, 12 ([Bericht](../research/nachzaehlung-rahmen-plan.md), Stand `e292a0bd1`, automatisch erhoben, Einordnungen ungeprüft):
  - Nach der „Einteilung“ gezählt importiert die Rahmenseite (175 Dateien) 205-mal aus Bereichen, in 72 Dateien: 50 Komponenten, 39 reine Module, 46-mal Stores, 5-mal Composables, 65-mal Fachmodule aus `src/shared`. Die Zeilen unter „Ziel“ zählen enger (nur `components/frame/*.vue` und `App.vue`).
  - 16 Fachdateien liegen im Rahmen, darunter sechs, die der Plan nicht nennt: `ProviderQuotaDetails.vue`, `frame/studio-sidebar-follow.ts`, `frame/checkout-parts.ts`, `frame/worktree-here.ts`, `frame/sidebar-activity-rows.ts`, dazu `RasterNotice.vue` und die beiden `RightSidebar*` aus der zweiten Prüfung. Umgekehrt liegen vier Module mit Inhalt des Rahmens in Fachordnern (`sessions/split-view.ts`, `terminal/alt-alone.ts`, `explorer/file-drag.ts`, `explorer/fuzzy.ts`).
  - **Lücke im Schnitt:** Von den 89 Importen von Komponenten und reinen Modulen deckt der Wortlaut einer Stufe 41, 23 sind unklar, für 25 ist keine Stufe zuständig (Einrichtung → Sessions und Board, Suche → `explorer/FileGlyph.vue`, `OperationStack`, Köpfe von Feld und Seitenleiste, Zugdaten, Geometrie der Felder, `ui` → `git-bar`, Start → `sessions/status`). 34 der 36 Importe der Stufen 1 bis 4 zeigen in einen Bereich, der erst in Stufe 5 Erweiterung wird: Der Plan sagt nicht, wer dessen Ansichten bis dahin anmeldet.
  - Größe nach berührten Dateien (kein Aufwand): Stufe 1 hat 10 Kerndateien mit 261 weiteren Importeuren und 278 Testdateien (ohne den Store `view` 145 und 96), Stufe 2 hat 20, Stufe 3 hat 15, Stufe 4 hat 23; die Bereiche der Stufe 5 haben zusammen 1080 Dateien (Sessions 327, Board 233, Vorschau 122).
  - Für keine der vier Seiten in `MainPages.vue` ist ein Grund belegt. Zwei entstanden auf Branches ohne die Plugin-API, zwei mit ihr. Kosten und Arbeitsstand sind Seiten mit Angaben; dafür hat der Behälter `pages` bis heute keine Form.
- Aus Entscheidung 36: `OperationStack.vue` zeigt `agent-access/AccessRequests.vue`; dafür fehlt die Art des Beitrags. Beantwortet mit Entscheidung 66.

Die Prüfung vom 24.12.2026 ([Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-24.md)) nannte 4 Befunde P0, 10 P1 und 4 P2. Die P0 und P1 sind mit den Entscheidungen 8 bis 31 beantwortet; eine zweite Prüfung für G2 und G3 steht aus. Offen für G5:

- Wie behandelt die Probe „Entfernen“ feste Kern-Erweiterungen? Heute entfernt sie auch Git. Mit Sessions als fester Erweiterung wäre sie der stärkste Beweis für A1, aber teuer. Beantwortet mit Entscheidung 67.
- Passt das Whiteboard als Überlagerung über den bestehenden Behälter (Entscheidung 28), oder ist es die eine Ausnahme zu Entscheidung 19? Weder noch: Der Behälter `dialogs` gilt erst mit einer Umgebung; beantwortet mit Entscheidung 83.
- Welches Ziel hat jede der 25 Arten von Beiträgen: Ansicht, Beitrag einer Region oder Fähigkeit (A7)? Beantwortet mit „Ziel je Art von Beitrag“ im Entwurf.
- Größe je Stufe. Bekannt ist: Den Store `view` importieren 142 Dateien unter `src` und 199 Testdateien, `frame/layout` 50 und 60, den Store `plugin-slots` 45 und 21. Beantwortet mit der Nachzählung oben (Größe nach berührten Dateien) und den Tickets je Stufe.
- Ein ADR hält die Entscheidungen 1, 2, 17 bis 19 und 26 fest, weil sie Q11 schärfen, die Host-API ändern und den Vertrag `stored-layout` öffnen. Beantwortet: ADR 0060, angenommen mit dem Urteil zu G5 am 25.12.2026.
- Eine Grenze für das Zeigen und Umhängen einer Ansicht (A9 nennt nur das Budget des Einstiegs) und wer „ausdrücklich gleich geladen“ entscheidet. „Gleich geladen“: beantwortet mit Entscheidung 71. Die Grenze für Zeigen und Umhängen: 100 ms (Entscheidung 89). Die Messweise: Entscheidung 109. Offen bleibt der heutige Wert (Ticket 22).
