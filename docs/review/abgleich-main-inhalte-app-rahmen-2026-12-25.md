# Abgleich des App-Rahmens mit `main`: Gemerktes und neue Inhalte

Stand 25.12.2026 · Gemerktes und neue Inhalte · geprüft: Plan auf `58e07e08a`, Code aus dem berechneten Merge mit `main` (`2aa834abd`) · Plan: [app-rahmen-als-huelle.md](../../.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md)

Geschrieben von einem frischen, nur lesenden Subagenten und unverändert übernommen, nur die Überschriften stehen eine Ebene tiefer. Was daraus folgt, steht im Plan (Entscheidungen 125 bis 128) und in den genannten Tickets.

## Prüfung des Entwurfs gegen `main`

**Gesamturteil:** Ich habe kein P0 gefunden. Stufe 1 darf gebaut werden, wenn vorher der neue Import aus den Releases entschieden ist (Befund 1) und Ticket 25 den leisen Schritt „Zurück“ regelt (Befund 2). Die Tickets 27, 28, 72 und 84 brauchen vor ihrem Bau eine Ergänzung, 49 einen Nachtrag.

**Der geprüfte Stand ist überholt.** `origin/main` steht inzwischen auf `b26e44f0d` (#336, Azure DevOps), nicht mehr auf `2aa834abd`. Das Urteil gilt für Tree `3986c7a8c`. #336 habe ich nur in Teilen angesehen (Befund 8). Bitte vor dem Bau einen neuen Merge-Tree bilden.

Wurzel: `C:\Projects\Minimap\.claude\worktrees\pr-357-versuch-terminal`. `R/` steht für `src/renderer/src/`, `T/` für `tests/unit/renderer/src/`, „Plan“ für `specs/app-rahmen-als-huelle.md`. HEAD enthält #79, #333, #351 und #378 schon; neu im Tree sind nur die Releases (#284).

### Befunde

**1 · P1 · Neuer Import vom Rahmen in einen Bereich (vor dem Merge von `main`; Tickets 17, 27)** – bestätigt
- **Heute:** `R/composables/use-page-exists.ts:8` und `:43` importieren `stores/releases`. Die Datei gehört zum Rahmen (`classes.json:35`).
- **Entwurf:** Die Listen führen nur ihre vier älteren Importe. Kein Ticket nennt den neuen. Entscheidung 80 (Plan:557) sagt, dass Listen auch bei einem Merge nur kürzer werden.
- **Folge:** Ich habe die Regel statisch nachgerechnet: 358 Importe statt 357, Ergebnis Exit 1. Nach dem Merge wären `rahmen-liste.test.ts` und `quality:static` also rot. Der Nutzer merkt nichts.
- **Vorschlag:** Den Nutzer eine einmalige Zeile bestätigen lassen, wie bei Entscheidung 80. Ticket 27 streicht sie, weil die Seite dann über `resolve` antwortet.

**2 · P1 · Leises „Zurück“ eines Agenten (Tickets 25, 55)** – bestätigt
- **Heute:** Ein Agent geht mit `history.back(how)` zurück (`R/composables/use-steered-views.ts:174–175`). `how` trägt `quiet` (`:207–208`), und das Ergebnis entscheidet über die Antwort an den Agenten (`:208–211`).
- **Entwurf:** `quiet` steht nur an `navigate` (Plan:355). `previous()` ist „nur lesen“ (Plan:358). Die Importtabelle nennt für `back` den Befehl „Zurück“ (`wege-rahmen-stores.md:49`); der hat in `src/shared/commands.ts:388` nur Titel, Taste und Geltungsbereich.
- **Folge:** Mit `navigate(previous())` entstünde ein neuer Eintrag im Verlauf statt eines Schritts zurück. Über den Befehl gingen `quiet` und das Ergebnis verloren.
- **Vorschlag:** `FrameApi` bekommt `back({ quiet }): Promise<boolean>`. Das braucht laut Plan:393 eine Entscheidung, weil es eine neue Form ist. Dabei `QuietSwitch` festlegen: Heute nimmt `mayShow` den inneren Typ `View` (`R/frame/view-transitions.ts:28–32`), im Vertrag sollte es `ViewTarget[]` sein.

**3 · P1 · Kopfzeile der Seitenleiste (Ticket 28)** – bestätigt; Ticket 28:46 vermerkt es, zieht aber kein Kriterium daraus
- **Heute:** Die Liste gibt dem Kopf `search`, `showAddMenu` und `overviewLink` (`R/composables/use-plugin-lists.ts:10–14`). Ein Klick auf „+“ vor dem Laden wartet (`:22–39`). Der Name führt aus einem offenen Board zurück und fragt vorher das Board (`R/components/frame/SidebarHeading.vue:132–137`).
- **Entwurf:** `head` (Plan:314, 394) kann Lupe und „+“ tragen. Für den Namen als Rückweg gibt es keinen Platz. Das Kriterium nennt nur `SessionFilterMenu` (Ticket 28:21).
- **Außerdem:** `RULES` (`R/frame/sidebar-heading.ts:48–60`) und `AREA_ACTIONS` (`sidebar-heading-actions.ts:88–105`) nennen Bereiche beim Namen, seit #284 auch die Releases (`:51`).
- **Folge:** Der Weg zu „Alle Whiteboards“ oder die Rückfrage könnte beim Umbau verloren gehen.
- **Tests:** Diese hängen an der heutigen Form und haben keine Ausnahme:
  - `T/composables/use-plugin-lists.node.test.ts` (ganz)
  - `T/components/whiteboards/WhiteboardsSidebar.test.ts:181` (Props)
  - `T/frame/sidebar-heading-actions.node.test.ts:76–88`
  - `T/frame/sidebar-heading.node.test.ts:31`

  `SidePanel.whiteboards.test.ts:11, 23, 36` prüft das Verhalten und sollte grün bleiben.
- **Vorschlag:** Ein Kriterium für Lupe, „+“ mit wartendem Klick und Rückweg. Dazu eine Angabe wie `overview?: { back, open }` im Vertrag und bestätigte Ausnahmen, falls die Module wegfallen.

**4 · P1 · Ein gelöschtes Release (Ticket 27)** – heutiges Verhalten bestätigt, Folge vermutet
- **Heute:** Es gibt zwei Antworten. Die offene Seite springt still zur Liste der Releases (`R/stores/workflow-navigation.ts:77–81`). Zurück und Vor überspringen den Eintrag (`R/frame/pages.ts:102–103`, Test `T/frame/pages.node.test.ts`). Bei Epics ist es genauso (`workflow-navigation.ts:72–75`).
- **Entwurf:** `resolve` gibt nur eine Antwort (Plan:313, 390). Bei `'gone'` schließt der Rahmen. Neue Angaben führen zur Liste, dann überspringt der Verlauf aber nicht mehr.
- **Folge:** Der Tab könnte sich schließen, statt die Liste zu zeigen, oder „Zurück“ landet auf der Liste.
- **Vorschlag:** Festlegen, dass der Verlauf auch Einträge mit geänderten Angaben überspringt, oder den Anlass an `resolve` geben. Das Ticket soll das Feature Backlog (`epic`, `releases`, `release`) neben Kosten und Arbeitsstand als Seite mit Angaben nennen; ein `release` steht nie ohne `releases` (`pages.ts:55–60`).
- **Ausnahme:** Die Zeilen 225–230 in `tab-memory.node.test.ts` stimmen noch, aus 274 ist 283 geworden.

**5 · P1 und P2 · Stapel des Fensters (Ticket 72)** – bestätigt
- **P1:** Der Stapel steht nur bei `notices.stackShown || access.waiting` (`R/components/frame/OperationStack.vue:41, 49`). `windowStack: { load }` (Plan:423) sagt dem Rahmen nicht, dass etwas wartet. Entweder bliebe eine Freigabe-Anfrage unsichtbar, oder der Rahmen behielte seinen Import. Vorschlag: `waiting: () => boolean` ergänzen.
- **P2:** `below` sperrt „Erteilen“ kurz, wenn ein Hinweis die Karte verschiebt (`R/components/agent-access/AccessRequests.vue:39–56`). Das verhindert, dass ein untergeschobener Klick Rechte erteilt. Die Erweiterung kann den Wert selbst aus `notices` rechnen. In den Tests zu `agent-access` und `frame` fand ich keinen, der `below` setzt. Vorschlag: Kriterium und Test dafür.

**6 · P2, vor dem Bau von Ticket 84 P1 · Whiteboard-Bibliothek ohne Umfang** – bestätigt
- **Heute:** Sie nutzt `view`, `drawer`, `sidebar`, `leave-guards` und `plugin-slots` (Aufzählung in Ticket 18:63).
- **Entwurf:** Ticket 84:15 nennt für `canvas` einen Import. Ticket 58:35 sagt, dass die Bibliothek zu `canvas` gehört. `components/whiteboards/` hat keine Liste (Ticket 18:64).
- **Folge:** Das Kriterium von 84 wäre erfüllt, obwohl diese Importe bleiben. Auch der Wegfall der Rückfrage (Entscheidung 121, Plan:598) hat hier kein Kriterium wie in Ticket 50.
- **Vorschlag:** Umfang neu zählen und die Bibliothek ausdrücklich nennen.

**7 · P2 · Eingaben an Releases (Ticket 49)** – bestätigt per Suche nach den Wächtern
- **Heute:** Änderungen liegen nur im Speicher (`R/stores/release-edits.ts:2–4`, `release-planning.ts:4`), ohne Wächter. Ein Wechsel der Ansicht behält sie. Beim Schließen des Fensters gehen sie ohne Frage verloren.
- **Entwurf:** A16 verlangt `unsaved` und `leave`. Ticket 49 nennt die Releases nicht.
- **Vorschlag:** Den Nutzer fragen, ob Minimap hier künftig nachfragen soll, und die Antwort eintragen.
- **Mitnehmen:** `releasePlace` fehlt in der Importtabelle. Gemeldet sind jetzt 40 Importe statt 34; drei neue gehen in `view` (`WorkflowView`, `BacklogViewSwitch`, `ReleasesView`), drei in den freien Dienst `environment`.

**8 · P2 · Azure DevOps, #336 (Ticket 28)** – im Diff gelesen, Importe nur als Näherung gerechnet
- Seite und Ribbon-Bereich kommen über vorhandene Behälter. Der Plan-Ordner nennt Azure nirgends.
- `ribbon-order.ts` nennt damit einen vierten Bereich, `CORE_PLUGIN_RIBBON_AREAS` hat sechs Einträge.
- In `tests/unit/shared/plugins/ribbon-areas.test.ts` wird aus Zeile 157 die 161; die Aufzählung ab Zeile 36 ist um einen Eintrag länger.
- Näherung: kein weiterer Import vom Rahmen in einen Bereich, aber `AzureBacklog.vue` → `view-tabs` als 41. gemeldeter Import.

### Geprüft und in Ordnung

- **Gemerktes:** `settings.ts`, `ribbon-areas.ts` und `stored-layout.ts` sind seit `bd8fa8bdc` bis zum geprüften Tree unverändert. `stored-tabs.ts:79–80` bekam nur wahlweise Felder, alte Tabs lesen sich also weiter.
- **Whiteboard-Entwürfe:** Beim Abbau schreibt die Ansicht. Scheitert das, bleibt das Dokument im Speicher (`R/composables/use-canvas-leave.ts:86–94`, `R/canvas/document-registry.ts:63–72`). Ich sehe keinen Verlust beim Wechsel des Tabs.
- **Whiteboards:** Seite, Liste und Dialoge passen in vorhandene Behälter. Welches Board offen ist, wird auch heute nicht gemerkt.
- **Autopiloten:** Die Ansicht ist ein Reiter in der Workflow-Bibliothek (`WorkflowLibrary.vue:28`), der auch heute nicht gemerkt wird. Stapel, Vorlagen und `boardEditor` deckt Ticket 62.
- **Zeilen der Seitenleiste:** Zweige, Knopf je Abschnitt und feste Höhe nutzt die Liste selbst. Der Vertrag braucht dafür nichts.
- **Ribbon-Reihenfolge:** Entscheidung 124 deckt sie.
- **Zonen:** Gemeinsame Module importieren keinen Bereich.

### Nicht geprüft

- App, Tests und E2E liefen nicht. Die Importzahlen stammen aus meiner Nachrechnung mit den Regeln des Repos.
- #336 im Einzelnen: Entwürfe, Dialoge und Umbau der Pull Requests.
- Der Name des Tabs für Releases.
- Die geänderten Tests aus #284 außerhalb von `frame/` habe ich nicht einzeln gegen die Testregel gelesen.

Im Repo habe ich nichts geändert.
