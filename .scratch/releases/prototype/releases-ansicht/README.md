# Releases planen im Feature Backlog

Clickdummy zu [Ticket 01](../../issues/01-clickdummy-releases-ansicht.md), Plan [Releases](../../spec.md) (D4 bis D6, D9 bis D11, D14 bis D25; Use Cases UC1 bis UC11). Runde 1 ist abgenommen (2026-12-24).

```
npm run clickdummy -- releases/releases-ansicht
npm run clickdummy:build -- releases/releases-ansicht   # dist/clickdummy.html, öffnet über file:///
```

## Durchklicken

1. Feature Backlog, Umschalter „Releases“: links das Backlog (Epics, Features, Tickets), rechts eine Bahn je offenem Release mit Status, Zieldatum, Fortschritt und dem, was dich braucht oder blockiert ist.
2. Eine Zeile aus dem Backlog auf eine Bahn ziehen (Epic, Feature oder Ticket), oder über ⋯ einplanen. Zwischen Bahnen ziehen verschiebt (D15); „Auch in … einplanen“ im Menü der Karte legt sie in ein zweites Release. Zurück aufs Backlog ziehen nimmt sie heraus.
3. Der Filter „nicht eingeplant“ zeigt, was in keinem offenen Release steht; die Plakette an einer Zeile nennt das Release.
4. Änderungen sammeln sich unten („3 Änderungen · Verwerfen · Speichern …“). „Speichern …“ zeigt den Diff je Release-Datei, erst dann wird geschrieben (D16).
5. „Neues Ticket …“ am Fuß einer Bahn: Titel, Feature wählbar oder „Ohne Feature“; der Pfad der Datei steht im Dialog (D17, D22).
6. „Neues Release …“ im Kopf: Version, Name, Zieldatum.
7. Die Version einer Bahn öffnet die Seite des Releases: Umfang mit Risiken, Freigabe (Liste der Kriterien, mit Ticket oder zum Abhaken; D18, D23), Pipeline („Release-Entwurf starten …“; D19, D25), Release Notes (D20). „Veröffentlichen …“ fragt für jedes offene Ticket: verschieben oder weglassen (D9).
8. „Abgeschlossen“ im Kopf: Liste der veröffentlichten und abgesagten Releases; ein veröffentlichtes hat den Reiter „Nachbeobachtung“ (D21).

## Echt und erfunden

- Echt: Grundkomponenten und Stile der App (`AppIcon`, `EpicStand`, `WorkflowDialog`, `DiffTable`, Schaltflächen, Umschalter, Statuswörter), die Namen der Bereiche dieses Repos, das Dateiformat aus der Spezifikation (`.scratch/releases/plan/<version>.md`).
- Erfunden: alle Releases, ihr Umfang, die Stände der Tickets, Freigabekriterien, Pipeline-Schritte, Release Notes und die Meldungen der Nachbeobachtung. Heute ist im Clickdummy der 24.12.2026.
- Noch offen (Spezifikation „Offen für später“ 3 und 4): der Name des Ordners für lose Tickets (hier `.scratch/releases/tickets/`) und wie ein Freigabekriterium in der Release-Datei steht.
- Entwürfe, die beim Bau nach `src/` ziehen: `PlanungsFlaeche.vue`, `BacklogBaum.vue`, `ReleaseBahn.vue`, `UmfangKarte.vue`, `ZustandWort.vue`, `ReleaseSeite.vue`, `Dialoge.vue`, `planung.ts` (Modell und Schreiben, Tickets 02 bis 05), `texte.ts` (in den Katalog `src/shared/i18n/`).
- Abweichung zur App: der Kopf „Feature Backlog“ ist nachgebaut, nicht das Fenster der App; das Backlog links ist ein eigener Baum, nicht die Epic-Karten der Ansicht „Features“.
- Geschrieben wird nichts. Das Protokoll im Panel zeigt, welche Datei die App mit welchem Inhalt schreiben würde.

## Hash-Links

| Link | Zustand |
|---|---|
| `#planung` | Planungsfläche mit drei offenen Releases |
| `#ziehen` | ein Feature mitten im Ziehen über einer Bahn |
| `#aenderungen` | drei Änderungen gesammelt |
| `#diff` | Diff vor dem Speichern |
| `#neues-ticket` | „Neues Ticket …“ ohne Feature |
| `#neues-release` | „Neues Release …“ |
| `#release` | Seite 0.1.0: Umfang und Risiken |
| `#freigabe` | Seite 0.1.0: Freigabe, fünf Kriterien mit Ticket, zwei zum Abhaken |
| `#pipeline-start` | Seite 0.1.0: Pipeline vor dem Start, „Release-Entwurf starten …“ |
| `#pipeline` | Seite 0.1.0: Pipeline läuft |
| `#notes` | Seite 0.1.0: Release Notes |
| `#veroeffentlichen` | „Veröffentlichen …“ mit offenen Tickets |
| `#abgeschlossen` | Liste der abgeschlossenen Releases |
| `#veroeffentlicht` | Seite 0.1.0-beta.7: Nachbeobachtung |
| `&leer` | keine Releases |
| `&ueberfaellig` | Zieldatum überschritten |
| `&abgesagt` | ein abgesagtes Release |
| `&ungueltig` | ungültige Datei mit Grund |
| `&last` | Lastdaten: sieben offene, zwölf abgeschlossene Releases |
| `&lang=en`, `&host=darwin` | Sprache, System |

## Nach Runde 1 entschieden

Der Clickdummy zeigt für ein Ticket ohne Feature den Pfad `.scratch/releases/tickets/NN-slug.md`. D26 ersetzt ihn: Das Ticket liegt im Sammel-Feature „Ohne Feature“ (Ticket 09). Der Reiter „Pipeline“ wartet auf `release-workflow/04` (D28, Ticket 13) und zieht bis dahin nicht nach `src/` um.
