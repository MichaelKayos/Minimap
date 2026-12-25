# Page Widgets

**Stand:** 25. Dezember 2026, Ideation, dritte Fassung. **Entschieden ist nur der Abschnitt „Vom Nutzer gesagt“.** Alles andere ist Vorschlag, Annahme oder Frage. Der „gesamte Umbau“ ist hier als Zielarchitektur (Pull Request #369) und App-Rahmen (#357) zusammen gelesen; frühestens danach wird gebaut.

Belege stehen in [Bestand](../research/page-widgets/bestand.md) und [Vergleich](../research/page-widgets/vergleich.md). „Rahmen-Plan“ meint `.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md` auf dem Branch `pr-357/entwurf-g5`; er liegt noch nicht auf diesem Branch, darum kein Link. Kürzel wie A15 oder „Entscheidung 89“ meinen seine Anforderungen und Entscheidungen, E-Nummern die der Zielarchitektur.

## Vom Nutzer gesagt

1. Jede Ansicht bekommt vier Bereiche für Widgets: links, rechts, oberhalb und unterhalb ihres Hauptinhalts.
2. In einem Bereich legt der Nutzer Widgets in einem Raster („Grid“) ab.
3. Zweck: Der Nutzer richtet sich seine Ansichten selbst weiter ein.
4. Das Feature bleibt in Ideation und kommt erst nach dem gesamten Umbau. Es darf schon genauer beschrieben werden.

Nicht gesagt sind: welche Widgets, in welcher Situation, ob überall oder je Projekt, ob geteilt, woher Widgets kommen.

## Problem und Hypothese (Annahmen)

- **Problem, angenommen:** Wer an einer Sache arbeitet, verlässt die Ansicht immer wieder kurz, nur um etwas nachzusehen. Beispiel: Du liest Pull Requests und willst wissen, welches Ticket auf deine Prüfung wartet. Das Ribbon (die Symbolleiste ganz links) nennt die Zahl, die Titel stehen auf der Seite Feature Backlog.
- **Hypothese:** Stehen zwei oder drei selbst gewählte Auskünfte neben dem Inhalt, fallen solche Wechsel weg, ohne dass die Ansicht unruhiger wird.
- **Belegt ist das nicht.** Belegt ist nur der Wunsch, sich Minimap einzurichten (auch beim [Ribbon](../../app-rahmen/specs/seitenleiste.md)). Dagegen spricht: Laut dem Suchauszug einer alten, kleinen Studie passen viele Nutzer nie etwas an, und in der Recherche zum Projekt-Dashboard wollten Nutzer lieber kleine Zustände an vorhandenen Listen.
- **Billigster Versuch, vor jedem Entwurf:** eine Woche lang notieren, wann du eine Ansicht nur zum Nachsehen verlassen hast, und was du gesucht hast. Kommen keine zwei wiederkehrenden Fälle zusammen, ist die Hypothese widerlegt. Dann ist eine kleine Angabe an der passenden Liste der bessere Weg.

## Begriffe

| Wort | Bedeutung in diesem Plan |
| --- | --- |
| **Hauptinhalt** | Was die Ansicht selbst zeigt, etwa die Liste der Pull Requests. |
| **Widget-Bereich** | Einer von vier Plätzen um den Hauptinhalt: oben, unten, links, rechts. Er gehört zur Ansicht. |
| **Widget** | Eine kleine Auskunft mit Titel und Sprung zum Ganzen. |
| **Gitter** | Die Schritte, in denen Widgets liegen (im Wunsch „Grid“). „Raster“ heißt in Minimap schon die Übersicht der Sessions. |
| **Zusammenstellung** | Welche Widgets in welcher Folge und Größe um eine Ansicht liegen. „Einrichtung“ heißt in Minimap schon „Projekt einrichten …“, „Anordnung“ schon die Aufteilung der Felder. |
| **Anpassen** | Der Zustand, in dem der Nutzer die Zusammenstellung ändert, wie „Ribbon anpassen“. |

Das Glossar führt „Widget“ heute als zu meidendes Wort für die Ansicht. Das passt: Ein Widget ist keine Ansicht. Es bekommt einen eigenen Eintrag erst, wenn die Idee weitergeht.

## Modell

```text
Fenster
┌─ Titelzeile ──────────────────────────────────────────────────┐
│ R │ linke  │ Ansicht im Hauptbereich                 │ rechte │
│ i │ Leiste │ ┌─ Bereich oben ──────────────────────┐ │ Leiste │
│ b │        │ │ [ Widget ][ Widget ]                │ │        │
│ b │        │ ├─ links ─┬─ Hauptinhalt ───┬─ rechts ┤ │        │
│ o │        │ │ [ W. ]  │                 │ [ W. ]  │ │        │
│ n │        │ │ [ W. ]  │                 │         │ │        │
│   │        │ ├─────────┴─────────────────┴─────────┤ │        │
│   │        │ │ [ Widget über zwei Schritte ]       │ │        │
│   │        │ └─ Bereich unten ─────────────────────┘ │        │
└─ Statusleiste ────────────────────────────────────────────────┘
```

- **Leer ist unsichtbar.** Ohne eigene Wahl sieht jede Ansicht aus wie heute: kein Rahmen, kein Knopf, kein Platzverlust.
- **Reihenfolge statt freier Koordinaten.** Gespeichert sind je Bereich die Folge der Widgets und ihre Größe in Schritten. Oben und unten füllen sie Zeilen von links nach rechts, links und rechts eine Spalte von oben nach unten. Bei anderer Breite brechen sie um, die Folge bleibt. Lücken füllt Minimap nicht mit späteren Widgets auf. Der Preis: Absichtliche Lücken und „genau in dieser Ecke“ gibt es nicht. Das ist weniger als ein freies Raster und braucht deine Zustimmung (Frage 5).
- **Feste Größen.** Jedes Widget nennt seine Vorgabe und die Größen, die es kann, etwa „klein“ und „breit“. Es wächst nie von selbst. Hat es mehr Einträge als Platz, zeigt es die ersten und darunter „12 weitere“ als Sprung zum Ganzen.
- **Ein Bereich hat eine Höchstgröße.** Liegt mehr darin, rollt der Bereich, nicht das einzelne Widget. Die Bereiche stehen fest und rollen nicht mit dem Hauptinhalt: Viele Ansichten rollen in sich selbst, von außen lässt sich dort nichts mitrollen.
- **Ein Widget liest und springt.** Es zeigt Zustand als Wort und öffnet das Ganze. Es hält keine ungespeicherte Arbeit, hat keinen Verlauf und fragt beim Schließen nichts. Amber gibt es, wie überall in Minimap, nur für das, was du beantworten musst.

## Verhältnis zu dem, was es gibt

| Was | Wofür | Abgrenzung |
| --- | --- | --- |
| **Regionen des Rahmens** | Feste Plätze des Fensters, geschlossene Menge | Widget-Bereiche sind keine neue Region. Sie liegen in der Fläche, die der Hauptbereich der Ansicht gibt. |
| **Rechte Leiste** | Ein Inhalt zur gerade gewählten Arbeit | Widget-Bereiche zeigen mehrere kleine Auskünfte, die du unabhängig davon gewählt hast. Wird es eng, geht die Leiste vor. |
| **Linke Leiste** | Finden und Wechseln | Bleibt, wie sie ist. |
| **Felder im Workspace** | Sessions, Terminals und Dateien nebeneinander | Wer neben einem Terminal arbeiten will, nimmt ein Feld. Ein Widget zeigt nie eine Session, ein Terminal oder einen Editor: Jeder Inhalt hat nur ein Zuhause (ADR 0049). |
| **Statusleiste, Ribbon** | Ein Wort oder eine Zahl fürs ganze Fenster | Ein Widget nennt die Einträge hinter der Zahl. |
| **Startseite ohne offenen Ordner** | Ordner wählen | Keine Widgets. Dort laufen die Bereiche der App noch nicht. |
| **Projekt-Dashboard** (Pull Request #60, Entwurf) | Eine Seite mit fester Rangfolge, die Minimap vorgibt | Nächster Verwandter: „Zur Prüfung“ und „Seit deinem Besuch“ sind dort schon geplant. Vorschlag: beides behalten, aber dieselben Bausteine nutzen, nichts doppelt bauen. |

Die Hülle mit den Bereichen zeichnet der Rahmen um die Ansicht. Die Ansicht merkt nur, dass sie kleiner ist. Sonst müsste jede Erweiterung vier Bereiche nachbauen, jede anders. Der Rahmen kennt dabei kein einzelnes Widget: Er zeigt es, wie eine Ansicht, nur über seine Kennung (A1, A3). Das ist mit dem Entwurf der ADR „App-Rahmen als reine Hülle“ (noch auf dem Branch `pr-357/entwurf-g5`) vereinbar, steht dort aber nicht; die neue Art von Beitrag braucht eine eigene Entscheidung.

Die Hülle gehört zum einzelnen Tab, nicht zum ganzen Hauptbereich. Hinter einer Seite bleibt der zuletzt gezeigte Workspace montiert (ADR 0049); nähme ihm ein Widget-Bereich der Seite Platz weg, brächen dort die Terminals um.

## Ablauf für den Nutzer

So sähe der volle Ausbau aus; was davon zuerst käme, steht unter „Kleinster nützlicher Umfang“.

1. **Beginnen:** Befehl „Widgets anpassen“, über die Suche und das Kontextmenü der Ansicht. Erst jetzt erscheinen die vier Bereiche mit ihrem Namen und „Widget hinzufügen“. Welche Bereiche hier nicht gehen, steht mit Grund als Wort da.
2. **Hinzufügen:** Aus einer Liste mit Name und einem Satz wählen. Das Widget landet am Ende des Bereichs, kein Zielen nötig.
3. **Verschieben:** Jedes Widget hat ein Menü: „Weiter nach vorn“, „Weiter nach hinten“, „In den Bereich …“. Ziehen ist die Abkürzung, nie der einzige Weg.
4. **Größe:** im selben Menü als Wahl, etwa „klein“ oder „breit“. Die Größe eines ganzen Bereichs ändert ein Teiler, mit Maus und Pfeiltasten wie bei den Feldern. Der Hauptinhalt passt sich erst beim Loslassen an, damit Terminals nicht laufend umbrechen.
5. **Entfernen:** im Menü, ohne Rückfrage, weil nur die Anordnung verloren geht. Danach steht „Rückgängig“ bereit.
6. **Zurücksetzen:** für diese Ansicht oder für alle. „Für alle“ fragt nach. Inhalte werden nie gelöscht.
7. **Fertig:** Knopf „Fertig“ oder Esc. Jede Änderung gilt sofort, es gibt kein Speichern.

**Nur mit der Tastatur:** Jedes Widget ist ein Halt mit Tab. Pfeiltasten wechseln darin zwischen seinen Einträgen, Enter öffnet den gewählten; der letzte führt zum Ganzen. Beim Anpassen öffnet die Menütaste oder Umschalt+F10 das Menü des Widgets. Nach dem Verschieben bleibt der Fokus auf dem Widget, eine Ansage nennt den neuen Platz („Zur Prüfung, unten, 2 von 3“). Nach dem Entfernen steht der Fokus auf dem nächsten Widget oder auf „Widget hinzufügen“. Esc schließt zuerst ein offenes Menü, dann das Anpassen; erst danach bekommt die Ansicht Esc. Eigene Tastenkürzel sind nicht vorgeschlagen.

## Wenn der Platz nicht reicht

Im Fenster der Vorgabe (1200 px) bleiben neben Ribbon und linker Leiste 904 px, mit offener rechter Leiste 652 px. Lägen dann links und rechts noch Bereiche zu je 200 px, blieben dem Hauptinhalt 252 px. Links und rechts zugleich gehen also nur in großen Fenstern. In der Höhe bleiben von 800 px nach Titelzeile, Tabs und Statusleiste rund 700 px, im kleinsten Fenster (420 px hoch) rund 320 px. Auch oben und unten kosten also spürbar: Zwei Bereiche zu je 160 px nähmen bei der Vorgabe fast die Hälfte. Die 200 und 160 px sind angenommen.

- **Der Hauptinhalt geht vor.** Jede Ansicht nennt, wie viel sie mindestens braucht. Ohne Angabe gilt eine gemeinsame Vorgabe, die noch zu messen ist.
- **Es zählt die Fläche der Ansicht,** nicht die Breite des Fensters.
- **Feste Folge beim Einklappen:** Reicht die Breite nicht, erst rechts, dann links. Reicht die Höhe nicht, erst unten, dann oben.
- **Eingeklappt heißt nicht weg.** In einer schmalen Zeile steht ein beschrifteter Knopf, etwa „Widgets rechts (2)“. Er öffnet die Widgets in einem Dialog. Ein Aufklappen über den Inhalt ginge im Design-Studio nicht: Die Browser-Vorschau liegt immer über allem anderen.
- **Die Zusammenstellung bleibt, wie sie gespeichert ist.** Ist wieder Platz, stehen die Bereiche wieder da. Zwischen Ein- und Ausklappen liegt etwas Abstand, damit an der Grenze nichts flackert.
- **Im schmalen Fenster** (bis 760 px, wo die linke Leiste zur Schublade wird) gibt es keine seitlichen Bereiche.

## Welche Ansicht trägt was

„Jede Ansicht“ ist der Wunsch. Der Vorschlag liest das zuerst als „jede Seite im Hauptbereich“.

| Ansicht | Oben, unten | Links, rechts | Warum |
| --- | --- | --- | --- |
| Pull Requests, Inbox, Archiv, Beendet, Einstellungen, Kosten, Projektkarte, Feature-Liste | ja | ja, bei genug Breite | Listen und Text vertragen weniger Fläche; je Seite zu prüfen |
| Sessions-Raster | ja, flach | nur in großen Fenstern | Zwei Spalten gibt es erst ab 1244 px Fensterbreite; ein Bereich von 200 px schöbe das auf rund 1450 px. Die Kacheln zeigen Terminals und sind mindestens 428 x 240 px groß |
| Board | ja, flach | nur in großen Fenstern | Unter 820 px legen sich die Ticket-Details über das Board |
| Workspace, auch mit nur einer Session oder Datei | später, nur um das Ganze | später | Jede Größenänderung bricht Terminals neu um; Felder gibt es schon |
| Design-Studio | später | nein | Seite, Rückmeldungen und Chat füllen die Breite; nichts darf die Browser-Vorschau überdecken |
| Startseite eines Arbeitsstands | ja, außen herum | ja, außen herum | Die Reihenfolge ihres Inhalts ist bewusst fest und bleibt es |
| Einzelnes Feld im Workspace, Ansichten in den Leisten | nein | nein | Felder dürfen bis 240 x 160 px schrumpfen, Leisten bis 200 px Breite; da bleibt kein Platz |
| Dialoge, Whiteboard | nein | nein | Keine Ansichten |

## Erste Widgets

| Widget | Was es zeigt | Datenquelle heute | Einschätzung |
| --- | --- | --- | --- |
| **Zur Prüfung** | Tickets in der Prüfspalte, mit Titel und Sprung | `reviewTickets` in `stores/workflow-state.ts`; das Ribbon zählt sie schon | Zuerst. Für das Dashboard hat der Nutzer diesen Block selbst entschieden. **Vorbehalt:** In diesem Projekt lagen beim Entwurf des Dashboards rund 390 Tickets in der Prüfspalte. Das Widget braucht darum eine Auswahl, etwa die zuletzt dazugekommenen; welche, ist auch dort offen. |
| **Laufende Workflows** | Name, Zustand als Wort, Sprung | `stores/workflow-runs.ts`; das Ribbon zählt sie schon | Als zweites. Daten sind da, der Bedarf ist Annahme. |
| **Pull Requests mit Anlass** | Prüfung rot, Review angefragt, offene Kommentare | `stores/pull-requests.ts`, Regel in `pull-requests/attention.ts` | Später. Die Daten lädt heute erst, wer sie öffnet; das Widget bräuchte „Stand von …“ und „Aktualisieren“. |
| **Seit deinem Besuch** | Was neu ist | Der Vergleichszeitpunkt gehört zu #60 und ist nicht gebaut | Mit dem Dashboard zusammen. |

**Vorerst nicht:**

- **Kosten:** Entschieden ist, dass Beträge nur auf den Kostenseiten stehen ([Kosten](../../kosten/spec.md)).
- **Systemmonitor:** Er misst bewusst nur, solange seine Seite zu sehen ist ([Systemmonitor](../../systemmonitor/spec.md)).
- **„Braucht dich“:** steht schon in Titelzeile, Ribbon, Raster und Startseite.
- **Werkzeuge, die ein Agent gebaut hat:** Sie müssten dauerhaft mitlaufen. Das wäre ein eigener Entwurf.

Kein Widget fragt etwas ab, nur weil es irgendwo liegt.

## Herkunft und Rechte

- **Zuerst nur Widgets aus Minimap** und seinen Kern-Erweiterungen.
- **Später Nutzer-Erweiterungen,** nachdem deren Ansichten einen eigenen Plan haben. Eine Erweiterung bietet Widgets im Manifest an. Sie legt nie selbst eines auf eine Ansicht.
- **Ein Widget hat keine eigenen Rechte.** Es erbt die seiner Erweiterung. Deren Code läuft im Fenster; eine Grenze je Widget wäre nur scheinbar ein Schutz. Darum zählt die Frage, ob du der Erweiterung vertraust. Sie kommt künftig auch bei einer selbst installierten Erweiterung, die keine besonderen Rechte nennt (E269, 25. Dezember 2026).
- **Von Agenten gebaute Widgets** nehmen denselben Weg wie eine Erweiterung, mit derselben Vertrauensfrage, oder sie laufen abgeschottet. Das wäre eine neue Entscheidung.

## Speichern

- **Eine Zusammenstellung je Art von Ansicht, auf diesem Rechner, in allen Ordnern gleich.** Alle Boards sehen also gleich aus; der Inhalt der Widgets folgt dem geöffneten Ordner. Offen als Frage 4.
- **Eigene Datei** im Benutzerdatenordner, etwa `widgets.json`. Nicht in den Einstellungen, denn Zustand der Oberfläche gehört laut Zielarchitektur (E131) in eigene Dateien. Nicht bei den Tabs, sonst ginge die Zusammenstellung mit dem Tab verloren.
- **Mehrere Fenster:** Der zuletzt geschriebene Stand gilt, wie heute bei den Tabs. Offene Fenster folgen; ein Fenster, in dem gerade angepasst wird, erst danach. Zu prüfen ist, ob dabei Änderungen verloren gehen können, weil hier alle Ordner eine Datei teilen.
- **Unbekanntes bleibt gespeichert.** Ein Widget einer abgeschalteten Erweiterung kommt mit ihr zurück.
- **Teilen im Team** gehört nicht in den ersten Umfang. Wenn es kommt, dann als bewusste Übergabe ohne Pfade und ohne die eigene Zusammenstellung zu überschreiben.

## Ausfall

- Ein Widget fällt für sich aus. Es behält Platz und Größe und zeigt seinen Namen, „nicht verfügbar“, den Grund als Wort, „Erneut versuchen“ und „Entfernen“.
- Es genügen die vier Gründe, die der Rahmen-Plan für Ansichten kennt: Laden gescheitert, Zeichnen gescheitert, Erweiterung aus, abgesicherter Start.
- Fällt ein ganzer Bereich aus oder ist die Datei unlesbar, bleibt der Hauptinhalt stehen und bedienbar. Die unlesbare Datei wird nicht still überschrieben.
- „Nichts da“ ist kein Ausfall: „Kein Ticket wartet auf Prüfung.“

## Leistung

- Der Hauptinhalt erscheint zuerst und wartet nie auf Widgets. Der Rahmen-Plan setzt dafür höchstens 100 ms; gemessen ist diese Zahl noch nicht.
- Die Größe der Bereiche ist schon vor dem Laden bekannt, darum springt nichts nach.
- Beim Start der App zählt nur die Prüfung, ob eine Zusammenstellung da ist. Gitter, Widgets und Anpassen laden erst bei Bedarf.
- Verdeckte und eingeklappte Widgets laden und rechnen nichts.
- Zu messen vor jeder festen Zahl: Kosten eines Widgets beim Zeigen einer Ansicht, Höchstzahl je Ansicht, Verhalten von Terminal und Browser-Vorschau beim Ändern der Bereichsgröße.

## Barrierefreiheit

- Der Hauptinhalt ist direkt anspringbar und bekommt nach dem Öffnen den Fokus, auch wenn oben Widgets liegen.
- Jeder belegte Bereich ist eine benannte Gruppe („Widgets unten“) mit einer Liste darin. Einzelne Widgets sind keine eigenen Landmarken, das würde Vorleser überladen.
- Tab- und Lesefolge entsprechen der gespeicherten Folge.
- Alles geht ohne Ziehen, auch mit einfachen Klicks (WCAG 2.5.7), und unabhängig davon mit der Tastatur (WCAG 2.1.1).
- Zustand steht immer auch als Wort. Änderungen im Inhalt eines Widgets werden nicht laufend angesagt. Nichts bewegt sich, um aufzufallen.

## Kleinster nützlicher Umfang

1. **Beobachten:** die Woche mit Notizen aus „Problem und Hypothese“. Kostet keinen Code.
2. **Clickdummy** mit allen vier Bereichen, an einer Liste, am Board und am Sessions-Raster, in 1200 x 800 px und einem großen Fenster. Er zeigt, welche Seiten überzeugen.
3. **Erste Ausbaustufe, falls beides dafür spricht:** nur der Bereich unten, nur auf der Seite Pull Requests, zwei Widgets („Zur Prüfung“, „Laufende Workflows“) in je einer festen Größe. Hinzufügen, vor und zurück schieben, entfernen, alles über das Menü.

Schon diese Stufe braucht die eigene Art von Beitrag, die gespeicherte Datei, das Verhalten bei Ausfall und den Weg mit der Tastatur. Darum ist sonst so wenig darin.

Danach, jede Stufe nur, wenn die davor benutzt wird:

- **Stufe 2:** Bereich oben, mehr Seiten mit Listen, zweite Größe, „Rückgängig“ und „Zurücksetzen“.
- **Stufe 3:** links und rechts, Teiler, Ziehen, Einklappen bei wenig Platz.

Unten zuerst, weil das dem Inhalt keine Breite nimmt, nicht neben den Leisten steht und den Anfang der Seite nicht verschiebt. **Das ist eine Reihenfolge, kein Abstrich:** Dein Wunsch nach allen vier Seiten bleibt das Ziel, bis du es änderst.

## Gehört nicht dazu

- Eine neue Region des Rahmens oder Änderungen an Titelzeile, Leisten und Statusleiste.
- Sessions, Terminals, Editoren oder ganze Ansichten als Widget.
- Widgets in einzelnen Feldern, in den Leisten, auf der Startseite ohne Ordner und außerhalb des Fensters von Minimap.
- Widgets, die sich selbst hinlegen, blinken, Abzeichen zeigen oder stören.
- Benannte Sätze von Zusammenstellungen, ein Marktplatz und Abgleich zwischen Rechnern.

## Voraussetzungen im Umbau

Gebraucht werden, wenn es so weit ist: das Ansichtsregister und `ViewHost` aus #357, die offenen Speicherschemata dort als Vorbild und die Trennung von Einstellungen und Zustand der Oberfläche aus #369. Für Widgets aus Nutzer-Erweiterungen zusätzlich deren eigener Plan.

**Hinweise zum Rahmen-Plan.** Nichts davon verlangt heute eine Änderung an Vertrag oder Tickets; alles lässt sich später ergänzen.

| Stelle | Was der Idee im Weg stünde |
| --- | --- |
| „Ansichts-Vertrag“, `ViewSpec` | Kein Feld für eine Mindestgröße des Inhalts und keines, mit dem eine Ansicht Bereiche ablehnt. Beides ginge später als wahlweise Daten. |
| „Ansichts-Vertrag“, `place.shell` | Die Ansicht nimmt die Hülle zum Fokussieren. Mit Widgets muss das die Hülle des Hauptinhalts sein, nicht die Fläche samt Widgets. |
| „Ansichts-Vertrag“, `sidebars.foldLeftBelow` | Richtet sich wie heute das Studio nach der Fensterbreite. Bereiche verkleinern eine Ansicht, ohne dass sich das Fenster ändert. |
| A2 und A3, geschlossene Regionen, was eine Ansicht ist | Kein Hindernis, aber die Grenze: Ein Widget braucht eine eigene Art von Beitrag und nach A20 eine Form im Manifest. |
| A15, Ansicht in Ansicht | Widgets als eingebettete Ansichten (`nested`) wären der kurze Weg. Vorschlag: nicht so. Eine Ansicht bringt Verlauf, Zuhause und Rückfrage beim Schließen mit, ein Widget braucht nichts davon. |
| Entscheidung 89, höchstens 100 ms | Muss für den Hauptinhalt allein gelten, nicht samt Widgets. |

Am hilfreichsten ist schon jetzt eine Gewohnheit: Ansichten richten sich nach der Größe ihres Platzes, nicht nach der des Fensters.

## Risiken

- **Kaum benutzt.** Anpassen kostet Zeit, und keines der geprüften Werkzeuge hat vier frei belegbare Bereiche um jede Ansicht. Darum zuerst beobachten und zeigen, dann bauen.
- **Doppelte Auskünfte.** Schon heute stehen manche Zahlen an vier Stellen. Darum die Regel: Ein Widget zeigt Einträge, nicht noch eine Zahl.
- **Enge.** Leisten und Bereiche nehmen dem Inhalt gemeinsam die Fläche. Darum geht der Hauptinhalt vor.
- **Schwer zurückzunehmen.** Ein ausgeliefertes Widget wieder zu streichen, verärgert Nutzer; Jira musste das aussetzen. Darum wenige.
- **Fremder Code.** Microsoft schaltete seine Gadgets wegen einer Sicherheitslücke ab. Darum zuerst nur eigene Widgets.
- **Mehr Prüfaufwand.** Jede Ansicht muss mit und ohne Bereiche funktionieren. Darum zuerst eine Seite.

## Vergleich

Quellen und Prüfstand jeder Aussage: [Vergleich](../research/page-widgets/vergleich.md).

| Werkzeug | Lösung | Was wir übernehmen würden |
| --- | --- | --- |
| [VS Code](https://code.visualstudio.com/docs/configure/custom-layout) | Feste Orte für Ansichten, kein freies Raster | Verschieben ohne Ziehen; Zurücksetzen einzeln und für alles |
| [Home Assistant](https://www.home-assistant.io/dashboards/sections/) | Kopf, Fuß und Seitenleiste um ein Raster; am nächsten an der Idee | Feste Schritte statt [dichtem Packen, das Karten springen ließ](https://www.home-assistant.io/blog/2024/03/04/dashboard-chapter-1/) |
| [Kibana](https://www.elastic.co/docs/explore-analyze/dashboards/arrange-panels) | Raster auf eigener Seite | Verschieben und Größe per Tastatur |
| [Grafana](https://github.com/grafana/scenes/blob/main/packages/scenes/src/components/layout/grid/SceneGridLayoutRenderer.tsx) | Raster auf eigener Seite, Ziehen erst über 768 px | Bei wenig Platz feste, vorhersehbare Folge |
| [Obsidian](https://obsidian.md/help/plugins/workspaces) | Benannte Anordnungen | Kein stiller Abgleich ganzer Dateien, dort gingen Anordnungen verloren |

## Offene Fragen

Die wichtigsten zuerst. Die erste entscheidet, ob die übrigen überhaupt zählen.

1. **Was hat dir zuletzt neben welcher Ansicht gefehlt?** Zwei oder drei Beispiele genügen. Empfehlung: eine Woche notieren, bevor etwas entworfen wird. Ohne Beispiel ruht die Idee.
2. **Wie steht das zum Projekt-Dashboard aus #60?** Empfehlung: Beide bleiben, mit gemeinsamen Bausteinen. Das Dashboard ist eine fertige Seite, Widgets sind deine Auswahl neben der Arbeit.
3. **Was heißt „jede Ansicht“?** Empfehlung: jede Seite im Hauptbereich, zuerst die einfachen Listen; nicht einzelne Felder und nicht die Leisten. Eine Ansicht darf Bereiche nur mit genanntem Grund ablehnen.
4. **Gilt eine Zusammenstellung überall oder je Projekt?** Empfehlung: je Art von Ansicht, in allen Projekten gleich, nur auf diesem Rechner.
5. **Genügen Reihenfolge und feste Größen, oder willst du Widgets frei auf Rasterplätze legen, auch mit Lücken?** Empfehlung: Reihenfolge und feste Größen; am Clickdummy entscheiden.
6. **Womit fangen wir an, wenn alle vier Seiten das Ziel bleiben?** Empfehlung: im Clickdummy alle vier, gebaut zuerst nur unten auf der Seite Pull Requests.
7. **Sind „Zur Prüfung“ und „Laufende Workflows“ die richtigen ersten Widgets?** Empfehlung: ja, solange die Antwort auf Frage 1 nichts anderes nahelegt; „Zur Prüfung“ nur mit einer Auswahl, weil die Liste sonst zu lang ist. Kosten und Systemmonitor bleiben draußen.
8. **Ab wann dürfen Widgets aus eigenen Erweiterungen oder von Agenten kommen?** Empfehlung: erst, wenn die eigenen sich bewährt haben, mit derselben Vertrauensfrage wie jede Erweiterung.
9. **Sollen Teams Zusammenstellungen teilen können?** Empfehlung: vorerst nein.
