---
title: "Releases"
description: "Releases im Feature Backlog planen und festhalten: Version, Daten, Status und Umfang aus Epics, Features und Tickets, eine Markdown-Datei je Release."
epic: "releasing-and-publishing"
---

# Releases

## Problem

Heute gibt es keinen Ort, an dem steht, was in ein Release gehört, wann es erscheinen soll und was es am Ende enthielt. Der Umfang des ersten Releases steht von Hand als Tabelle in [release/spec.md](../release/spec.md); ob er erledigt ist, muss man Ticket für Ticket nachsehen. Wer ein Release plant, will den Umfang aus Epics, Features und Tickets zusammenstellen, den Fortschritt sehen und beim Veröffentlichen festhalten, was wirklich drin war.

Für wen: Entwickler und Teams, die mit Minimap und Agenten ein Produkt bauen und in Releases ausliefern. Sie planen in Minimap und lesen dieselben Dateien im Repository, auch ohne Minimap.

Drei Bereiche haben ähnliche Namen und sind getrennt:

- [`release`](../release/spec.md) sammelt die Freigabekriterien des Early-Access-Releases (Epic `early-access-release`). Er bleibt dafür bestehen (D7).
- [`release-workflow`](../release-workflow/spec.md) baut Pakete, Tags und GitHub-Releases in `.github/workflows/pakete.yml` (Anleitung `docs/howto/beta-release.md`).
- `releases` (dieser Bereich) plant und dokumentiert Releases in Minimap. Er baut nichts (D2).

„Release“ ist ein eigenes Wort und nicht die *Fassung* eines Workflows: „Veröffentlichen“ im Bereich [Workflows](../workflows/spec.md) legt eine unveränderliche Fassung einer Workflow-Definition an. Ein Release ist ein Stand des Produkts (Eintrag **Release** in `GLOSSARY.md`, [ADR 0042](../../docs/adr/0042-releases-als-markdown-dateien-im-backlog.md)).

## Hypothese

Wir glauben, dass eine Planungsfläche im Feature Backlog, die Umfang, Fortschritt und Freigabe eines Releases aus den vorhandenen Tickets zeigt, das Nachsehen Ticket für Ticket und die Tabelle von Hand ersetzt. Widerlegt ist sie, wenn das erste Release trotzdem neben Minimap geplant wird.

## Ziel

Das Release 0.1.0 wird in Minimap geplant, geprüft und veröffentlicht (D7). Ausgangswert: eine Tabelle von Hand in `release/spec.md`. Zeitpunkt: legt der Nutzer fest.

## Anforderungen

Aus den Use Cases der Release-Planung (UC1 bis UC11 unten) und aus D1 und D8. Die Tickets nennen sie in `**Anforderungen:**`.

- **A1** · muss · Ein Release mit Version, Name und Zieldatum anlegen und seine Felder ändern · Quelle: UC1, D4
- **A2** · muss · Epics, Features und Tickets aus dem Backlog in ein Release einplanen · Quelle: UC2, D14
- **A3** · muss · Umplanen: in ein anderes Release, in zwei Releases, zurück in den Backlog · Quelle: UC3, D15
- **A4** · muss · Den Fortschritt je Release, Epic und Feature jederzeit als Wort sehen · Quelle: UC4, D4, D12
- **A5** · muss · Risiken eines Releases erkennen: überfällig, blockiert, in zwei Releases, nicht eingeplant · Quelle: UC5, D18
- **A6** · muss · Die Freigabe an Kriterien mit Stand prüfen · Quelle: UC6, D23
- **A7** · muss · Veröffentlichen hält fest, was drin war; offene Tickets werden verschoben oder weggelassen · Quelle: UC7, D5, D9
- **A8** · soll · Den Release-Workflow aus einem Release starten und seinen Stand sehen · Quelle: UC8, D19; wartet (D28)
- **A9** · muss · Einen Entwurf der Release Notes aus den erledigten Tickets ableiten · Quelle: UC9, D20
- **A10** · muss · Nachsehen, was ein Release enthielt, und was danach zu ihm gemeldet wurde · Quelle: UC10, D7, D27
- **A11** · muss · Ein Ticket im Release anlegen, mit oder ohne Feature · Quelle: UC11, D17, D26
- **A12** · muss · Jedes Release ist eine Markdown-Datei, die sich ohne Minimap lesen lässt; Minimap schreibt sie nur nach einem Diff · Quelle: D1, D8, ADR 0042
- **A13** · soll · Am Ticket sehen, in welchem Release es steht, und es von dort einplanen · Quelle: „Offen für später“ 2, D33 (Vorschlag)

## Entscheidungen

Aus dem Grilling vom 2026-12-20.

- **D1 Eine Datei je Release.** Jedes Release ist eine Datei `.scratch/releases/plan/<version>.md`. Die Dateien liegen unter `plan/`, damit sie weder als Feature noch als Ticket gelten. Frontmatter: `schema_version: 1`, `version`, `name`, `planned_release_date`, `release_date`, `status`, `scope` und nach dem Veröffentlichen `shipped`. Darunter freier Markdown-Text.
- **D2 Nur Plan und Nachweis.** Ein Release in Minimap hält Umfang, Daten und Status fest. Minimap baut, taggt und veröffentlicht vorerst nichts auf GitHub. Die Verbindung zum Release-Workflow kommt mit `release-workflow/04`. Geändert durch D19: Minimap löst den Release-Workflow aus und zeigt seinen Stand.
- **D3 Umfang nur in der Release-Datei.** `scope` ist eine Liste aus `- epic: <id>`, `- feature: <bereich>` und `- ticket: <bereich>/NN`. Tickets und `spec.md` werden dafür nicht geändert.
- **D4 Version, Status und Fortschritt.** Die Version ist SemVer mit Vorabversionen (`0.2.0-beta.1`), eindeutig und gleich dem Dateinamen. Den Status setzt man von Hand: geplant, in Arbeit, veröffentlicht, abgesagt. Der Fortschritt kommt aus den Tickets und steht als Wort da („12 von 30 Tickets erledigt“). Ab „veröffentlicht“ ist `release_date` Pflicht.
- **D5 Offener Umfang, dann fest.** Solange das Release offen ist, gelten Epics und Features im Umfang lebendig: Neue Tickets darin gehören dazu. Bei „Veröffentlichen …“ schreibt Minimap nach einem Diff die Liste der erledigten Tickets als `shipped`. Danach ist das Release fest.
- **D6 Ansicht im Feature Backlog.** Eine Ansicht „Releases“ im Feature Backlog zeigt die Liste, die Seite eines Releases und die Auswahl des Umfangs. Es gibt keinen neuen Ribbon-Bereich. Zuerst kommt ein Clickdummy. Die Liste ist seit D14 eine Planungsfläche mit Bahnen.
- **D7 Erstes Release 0.1.0.** Der Umfang aus `release/spec.md` wird das erste Release `0.1.0`, mit den dort genannten Tickets als Umfang. Der Bereich `release` bleibt für seine Freigabekriterien.
- **D8 Schreiben mit Diff gegen den gelesenen Stand.** Änderungen auf der Seite eines Releases schreiben Frontmatter und Umfang erst nach einem Diff, und nur auf den Stand, den Minimap gelesen hat (`expect`, wie bei `ENVIRONMENT.md` in `src/main/environment/environment-file.ts`). Dafür braucht es keine zusätzlichen Rechte.
- **D9 Veröffentlichen mit offenen Tickets.** „Veröffentlichen …“ listet die Tickets im Umfang, die nicht erledigt sind. Jedes wird in ein anderes offenes Release verschoben oder weggelassen. Nur erledigte kommen in `shipped`. Ein veröffentlichtes Release öffnet die Oberfläche nicht wieder; das geht nur von Hand in der Datei.
- **D10 Ein Ticket in mehreren Releases.** Ein Ticket darf in zwei offenen Releases stehen. Die Oberfläche zeigt das als Wort („in 2 Releases“) und blockiert nichts.
- **D11 Lesen mit Valibot je Feld.** Gespeicherte und fremde Daten liest Minimap mit Valibot je Feld. Ein ungültiges Feld gilt als nicht gesetzt. Eine kaputte Datei zeigt Minimap mit ihrem Grund. Vorbilder: `src/shared/agent-profiles/model.ts`, `src/shared/environment-file/read.ts`.
- **D12 Nenner des Fortschritts.** Tickets mit `wontfix` und archivierte, nicht erledigte Tickets zählen weder als erledigt noch im Nenner; die Seite nennt sie als Wort („2 verworfen“). Tickets eines Features mit `Status: sunset` ebenso.
- **D13 Abgesagt.** Ein abgesagtes Release lässt sich in der Oberfläche wieder auf geplant setzen. Solange es abgesagt ist, ist es nicht offen: kein Ziel in „Veröffentlichen …“, zählt nicht für „in 2 Releases“.

## Festlegungen beim Aufschreiben

Diese Punkte haben die Entscheidungen offen gelassen; sie sind hier festgelegt, damit die Tickets zusammenpassen. Wer sie anders will, ändert sie hier und in den Tickets.

1. **Status als englische Kennung.** In der Datei steht `planned`, `in-progress`, `released` oder `cancelled`, wie `resolved` in Tickets. Die Wörter „geplant“, „in Arbeit“, „veröffentlicht“, „abgesagt“ (englisch „planned“, „in progress“, „released“, „cancelled“) kommen aus dem Katalog. Fehlt der Status oder ist er ungültig, gilt das Release als geplant.
2. **Offen** heißt: Status geplant oder in Arbeit. Nur offene Releases nehmen in „Veröffentlichen …“ Tickets auf (D9) und zählen für „in 2 Releases“ (D10).
3. **Erledigt** heißt: `isDone` in `src/shared/workflow/board.ts`. Die Regel wird nicht neu geschrieben.
4. **Basisordner.** Der Ordner ist `<Basisordner>/releases/plan/`, in der Vorgabe `.scratch/releases/plan/` (`root` in `.minimap/workflow.json`). Fehlt der Ordner, gibt es noch keine Releases; das erste „Neues Release …“ legt ihn an. Der Ordner `releases/` mit nur `plan/` darin ist kein Feature.
5. **Version.** SemVer 2.0.0 ohne Präfix `v` und ohne Build-Metadaten (`+…`), weil sie keine Reihenfolge haben. Die Liste ordnet nach SemVer. Die Version ändert sich nach dem Anlegen in der Oberfläche nicht, denn sie ist der Dateiname; umbenennen geht von Hand.
6. **Daten** als Zeichenkette `JJJJ-MM-TT`. `release_date` darf leer sein, solange das Release nicht veröffentlicht ist.
7. **Nach dem Veröffentlichen** lesen Seite und Fortschritt `shipped`, nicht mehr den lebendigen Umfang. `scope` bleibt als Plan stehen. Der Fortschritt heißt dann „n Tickets ausgeliefert“ (D30).
8. **Zwei Dateien beim Verschieben (D9).** Verschiebt „Veröffentlichen …“ Tickets in ein anderes Release, zeigt der Diff alle betroffenen Dateien. Vor dem Schreiben prüft Minimap den gelesenen Stand jeder Datei; hat sich eine geändert, schreibt es keine. Es schreibt erst die Ziel-Releases, zuletzt das veröffentlichte. Bricht es dazwischen ab, steht ein Ticket höchstens in zwei Releases, was D10 erlaubt.
9. **Text und unbekannte Schlüssel bleiben.** Schreiben ändert nur die Felder, die sich ändern; Markdown-Text, unbekannte Schlüssel, Kommentare, Reihenfolge, BOM und Zeilenenden bleiben (wie bei `ENVIRONMENT.md`).
10. **Form eines Freigabekriteriums (D23).** `criteria` im Frontmatter ist eine Liste von Einträgen mit `title` und entweder `ticket: "<bereich>/NN"` oder `done: true|false`. Mit Ticket kommt der Stand von dort: „erfüllt“, wenn es erledigt ist (Festlegung 3), sonst sein Stand als Wort wie im Umfang; ein Ticket, das es nicht gibt, heißt „nicht gefunden“ und zählt als nicht erfüllt. Ohne Ticket gilt `done`; fehlt es, ist das Kriterium offen. Abhaken schreibt nur dieses Feld, nach dem Diff (D8). Die Liste steht im Frontmatter und nicht als Checkliste im Text, damit sie wie die übrigen Felder gelesen (D11) und geschrieben (Festlegung 9) wird.
11. **Release Notes im Text (D20).** Der Entwurf steht im Text der Release-Datei unter der Überschrift `## Release Notes`, bis zur nächsten Überschrift derselben oder einer höheren Ebene. „Entwurf erzeugen“ schreibt den Abschnitt nach dem Diff, „Neu erzeugen …“ ersetzt nur ihn. Er listet die Titel der erledigten Tickets des Umfangs, nach dem Veröffentlichen die aus `shipped`: Tickets vom Typ `bug` unter „Behoben“, alle anderen unter „Neu“ (englisch „Fixed“, „New“), in der Sprache der App beim Erzeugen. Der Abschnitt ist danach freier Text; Minimap liest ihn nur, um ihn anzuzeigen.
12. **Meldungen (D27).** `follow_ups` ist eine Liste von Ticket-Kennungen `<bereich>/NN` wie `shipped`. Neben dem Abschnitt der Release Notes (Festlegung 11) ist es das Einzige, das Minimap an einem veröffentlichten Release noch schreibt (D5, D9 bleiben für alles andere). Die Seite zeigt je Meldung Titel, Typ und Stand als Wort; ein Ticket, das es nicht gibt, heißt „nicht gefunden“.
13. **Sammel-Feature (D26).** Minimap findet den Ordner über `imported_bucket: "without-feature"`, in jeder Sprache der App. Fehlt er, legt das erste „Neues Ticket …“ ohne Feature ihn an, mit dem Namen und der `spec.md`, die der Import schreibt. Er gehört zu keinem Epic.
14. **Risiken (D18).** Die Seite eines offenen Releases nennt: Zieldatum überschritten (`planned_release_date` vor heute), blockierte Tickets (ein Ticket aus `Blocked by` ist nicht erledigt) und Tickets, die in zwei offenen Releases stehen (D10). Die Bahn nennt Datum und blockierte Tickets. „Nicht eingeplant“ ist kein Risiko eines Releases, sondern der Filter des Backlogs.
15. **Plakette im Backlog.** Eine Zeile im Backlog der Planungsfläche nennt die Version des offenen Releases, in dem sie steht; bei mehreren die kleinste nach SemVer und die Zahl („0.1.0 +1“). Ein Epic oder Feature gilt als eingeplant, wenn es selbst im Umfang steht, nicht schon, wenn es einzelne seiner Tickets tun.
16. **Verworfene Tickets beim Veröffentlichen (D9, D12).** Die Liste in „Veröffentlichen …“ führt nur Tickets, die noch erledigt werden könnten. Verworfene (D12) stehen nicht darin; der Dialog nennt sie in der Summe („1 verworfen“), und sie kommen nicht in `shipped`.

## Release-Planung

Entscheidungen vom 2026-12-24, vor dem Clickdummy. Konzeptseite mit Use Cases, User-Flow und Drahtmodellen: [Release-Planung Konzept](https://claude.ai/artifact/7qr9TFF471r7funNJGVqm4) (privat). D14 und D16 bis D21 hat der Nutzer vor dem Clickdummy entschieden, D15, D22 und D23 in Runde 1 am Clickdummy ([Review-Seite](https://claude.ai/artifact/LsXSUHw2fLDRD1MGbt2DMq), privat); D24 und D25 zeigt der Clickdummy, der Nutzer hat Runde 1 mit „Passt so“ abgenommen. D26 bis D28 hat der Nutzer beim Schneiden der Tickets entschieden (2026-12-24).

- **D14 Planungsfläche mit Bahnen.** Die Ansicht „Releases“ im Feature Backlog (D6 bleibt) ist eine Planungsfläche: links der Backlog als Baum aus Epics, Features und Tickets, rechts je Release eine Bahn in der Reihenfolge der Versionen. Eine Karte auf eine Bahn ziehen heißt ein Eintrag in `scope` (D3 bleibt); es gibt keine Positionen und keine zweite Datei. Die Bahn ersetzt die Liste der Releases aus D6. Eine freie Fläche (Canvas mit Rahmen je Release) gibt es hier nicht.
- **D15 Ziehen verschiebt.** Eine Karte von einem Release in ein anderes ziehen verschiebt sie; „Auch in … einplanen“ im Menü der Karte lässt sie in beiden (D10). Zurück in den Backlog nimmt sie aus dem Umfang. Veröffentlichte und abgesagte Releases nehmen nichts auf.
- **D16 Sammeln, dann Diff.** Züge auf der Planungsfläche schreiben nicht einzeln. „n Änderungen · Speichern …“ zeigt einmal den Diff aller betroffenen Release-Dateien und schreibt dann nach Festlegung 8 (D8 bleibt).
- **D17 Tickets im Release anlegen.** „Neues Ticket …“ auf einer Bahn legt ein Ticket an und nimmt es in den Umfang. Ein Feature ist dabei möglich, aber nicht nötig: Ein Ticket darf nur zum Release gehören; wo es dann liegt, sagt D22.
- **D18 Freigabe prüfen.** Die Seite eines Releases zeigt Freigabekriterien mit Stand und die Risiken des Releases: Zieldatum überschritten, blockierte Tickets, Tickets in zwei Releases.
- **D19 Pipeline auslösen.** Aus einem Release lässt sich der Release-Workflow starten (Entwurf, Pakete, Tag); die Seite zeigt seinen Stand. Das ändert D2: Minimap plant und dokumentiert nicht mehr nur. Gebaut wird weiter in `pakete.yml` (`release-workflow`).
- **D20 Release Notes.** Aus den ausgelieferten Tickets entsteht ein Entwurf der Release Notes im Text der Release-Datei.
- **D21 Nachbeobachtung.** Die Seite eines veröffentlichten Releases zeigt, was danach zu ihm gemeldet wurde (Fehler, Nachtläufe).
- **D22 Lose Tickets in einem eigenen Ordner.** Ein Ticket ohne Feature (D17) liegt in einem Ordner für lose Tickets, unabhängig vom Release (Arbeitsname `.scratch/releases/tickets/NN-slug.md`). So wechselt es das Release (D15) oder steht in zweien (D10), ohne dass die Datei umzieht. Nicht gewählt: ein Ordner je Release (`plan/<version>/issues/`). Der Ort ist durch D26 festgelegt.
- **D23 Freigabekriterien als Liste mit Ticket-Bezug.** Die Freigabekriterien (D18) sind eine Liste in der Release-Datei. Ein Eintrag kann auf ein Ticket zeigen, dann kommt sein Stand von dort („erfüllt“, „läuft“, „offen“); ein Eintrag ohne Ticket wird von Hand abgehakt. Nicht gewählt: alle Tickets eines Bereichs als Kriterien; eine Liste ganz ohne Tickets.
- **D24 „Offen“ und „Abgeschlossen“.** Die Planungsfläche zeigt nur offene Releases als Bahnen. Ein Umschalter im Kopf („Offen n · Abgeschlossen n“) wechselt zur Liste der veröffentlichten und abgesagten Releases; sie stehen nicht als eingeklappte Bahnen am Ende (ändert D6 an dieser Stelle).
- **D25 Pipeline im eigenen Reiter.** „Release-Entwurf starten …“ steht im Reiter „Pipeline“ der Seite eines Releases, getrennt von „Veröffentlichen …“ (D9). „Veröffentlichen …“ schreibt die Release-Datei und startet nichts.

- **D26 Sammel-Feature für lose Tickets.** Der eigene Ordner aus D22 ist ein Feature-Ordner „Ohne Feature“, derselbe, den „Anforderungen importieren …“ anlegt (`imported_bucket: "without-feature"` in seiner `spec.md`). Ein loses Ticket ist damit ein gewöhnliches Ticket `<ordner>/NN`: Board, Fortschritt, `scope` und Autopilot brauchen nichts Neues. Die Planungsfläche nennt es an der Karte „ohne Feature“. Nicht gewählt: ein Ordner außerhalb des Boards (`releases/tickets/`, wie im Clickdummy der Runde 1), weil ihn weder Board noch Autopilot lesen.
- **D27 Meldungen in der Release-Datei.** Was nach dem Veröffentlichen zu einem Release gemeldet wurde (D21), steht als Liste `follow_ups` mit Ticket-Kennungen in der Release-Datei. „Meldung zuordnen …“ auf der Seite fügt ein Ticket hinzu; von selbst kommt nichts dazu. Nicht gewählt: alle Fehler-Tickets nach Datum.
- **D28 Die Pipeline wartet.** `pakete.yml` kennt noch keinen Release-Entwurf (`release-workflow/04`), und die App startet noch keine Workflows. Ticket 13 baut D19 und D25, sobald `release-workflow/04` erledigt ist; bis dahin hat die Seite eines Releases keinen Reiter „Pipeline“.

D29 bis D32 hat der Nutzer am 2026-12-25 an Bildern der gebauten App entschieden.

- **D29 Veröffentlichen nennt die Freigabekriterien.** „Veröffentlichen …“ nennt die Summe der Freigabekriterien („2 von 5 Kriterien erfüllt“) und listet die nicht erfüllten mit Stand als Wort. Es sperrt nicht: Wer veröffentlicht, entscheidet. Ohne Kriterien steht nichts da. Nicht gewählt: sperren, bis alle erfüllt sind; die Kriterien im Dialog nicht nennen.
- **D30 Ein veröffentlichtes Release steht fest.** Sein Fortschritt heißt „n Tickets ausgeliefert“, gezählt aus `shipped`, ohne Balken und ohne den lebendigen Stand der Tickets. Wird ein ausgeliefertes Ticket später wieder geöffnet, ändert das nichts am Release; was danach kommt, läuft über Meldungen (D27). Nicht gewählt: den Fortschritt weiter aus dem Stand der Tickets zählen.
- **D31 Zahl am Reiter „Freigabe“.** Der Reiter trägt die Zahl der nicht erfüllten Kriterien, wie „Meldungen“ die Zahl der offenen Meldungen; ist alles erfüllt, steht keine Zahl da. Die Summe „n von m erfüllt“ steht im Reiter. Nicht gewählt: „5/7“ am Reiter wie im Clickdummy.
- **D32 Meldungen als Reiter.** Die Meldungen (D21, D27) stehen im Reiter „Meldungen“, den nur ein veröffentlichtes Release hat, nicht in einem Abschnitt „Nachbeobachtung“ unter dem Umfang wie im Clickdummy.

### Use Cases

| Nr. | Use Case | Ergebnis | Entscheidung |
|---|---|---|---|
| UC1 | Release anlegen | Version, Name, Zieldatum; eine leere Bahn | D1, D4 |
| UC2 | Umfang einplanen | Epic, Feature oder Ticket aus dem Backlog auf eine Bahn gezogen | D14 |
| UC3 | Umplanen | Karte in ein anderes Release oder zurück in den Backlog | D15 |
| UC4 | Fortschritt sehen | je Release, Epic und Feature: erledigt, läuft, braucht dich, blockiert | D4, D12 |
| UC5 | Risiken erkennen | Datum überschritten, blockiert, nicht eingeplant, in 2 Releases | D10, D18 |
| UC6 | Freigabe prüfen | Freigabekriterien mit Stand | D18 |
| UC7 | Veröffentlichen | offene Tickets verschoben oder weggelassen, `shipped` geschrieben | D5, D9 |
| UC8 | Pipeline auslösen | Release-Workflow gestartet, Stand sichtbar | D19 |
| UC9 | Release Notes ableiten | Entwurf im Text der Release-Datei | D20 |
| UC10 | Nachsehen und nachbeobachten | was drin war, was danach gemeldet wurde | D7, D21 |
| UC11 | Ticket im Release anlegen | neues Ticket im Umfang, mit oder ohne Feature | D17 |

### User-Flow

1. Im Feature Backlog auf „Releases“ wechseln: links der Backlog, rechts die Bahnen.
2. „Neues Release …“: Version, Name, Zieldatum.
3. Karten aus dem Backlog auf die Bahn ziehen; der Filter „nicht eingeplant“ zeigt, was keinem offenen Release gehört. „Neues Ticket …“ auf der Bahn legt eines an.
4. „n Änderungen · Speichern …“: Diff aller betroffenen Release-Dateien, dann schreiben.
5. Verfolgen: Die Bahn nennt den Stand als Wort und Balken; ein Epic oder Feature öffnet sein Board.
6. Umplanen: Karten ins nächste Release ziehen, Zieldatum auf der Seite des Releases ändern.
7. Freigabe prüfen auf der Seite des Releases: offene Tickets, Freigabekriterien, Risiken.
8. „Veröffentlichen …“: offene Tickets verschieben oder weglassen, Diff, `shipped`; danach Pipeline und Release Notes.
9. Nachsehen: Veröffentlichte und abgesagte Releases stehen unter „Abgeschlossen“ (D24) und lassen sich nur lesen.

## Dateiformat

`.scratch/releases/plan/0.2.0-beta.1.md`, offen:

```markdown
---
schema_version: 1
version: "0.2.0-beta.1"
name: "Releases im Backlog"
planned_release_date: "2027-01-15"
release_date: ""
status: "in-progress"
scope:
  - epic: "releasing-and-publishing"
  - feature: "updates"
  - ticket: "workflow-board/88"
criteria:
  - title: "Pakete veröffentlichen"
    ticket: "release/02"
  - title: "Lizenzhinweise geprüft"
    done: true
---

# 0.2.0-beta.1: Releases im Backlog

Ziel, bekannte Einschränkungen.

## Release Notes

### Neu

- Releases im Feature Backlog planen

### Behoben

- Filter des Boards leer nach Neustart
```

Nach „Veröffentlichen …“ (D5, D9):

```yaml
release_date: "2027-01-20"
status: "released"
shipped:
  - "releases/02"
  - "releases/03"
  - "updates/04"
follow_ups:
  - "updates/07"
```

Werte in Anführungszeichen, damit YAML Version und Daten nicht als Zahl oder Zeitpunkt liest. `scope` ist eine Liste von Einträgen mit genau einem Schlüssel. `shipped` und `follow_ups` sind Listen von Ticket-Kennungen `<bereich>/NN` (Festlegung 12). `criteria` ist eine Liste von Einträgen nach Festlegung 10. Die Release Notes stehen im Text (Festlegung 11).

### Umfang auflösen

- `epic: <id>`: alle Features, deren `spec.md` `epic: "<id>"` trägt, mit allen ihren Tickets.
- `feature: <bereich>`: alle Tickets unter `<bereich>/issues/`.
- `ticket: <bereich>/NN`: dieses Ticket.

Ein Ticket, das über mehrere Einträge kommt, zählt einmal. Ein Eintrag, der auf nichts zeigt (Epic, Feature oder Ticket gibt es nicht), heißt „nicht gefunden“ und zählt nicht im Fortschritt. Ein ungültiger Eintrag (kein bekannter Schlüssel, mehr als ein Schlüssel, falsches Muster) gilt als nicht gesetzt (D11) und erscheint als Problem der Datei.

### Zustand einer Datei als Wort

- **gültig**: alle Felder lesbar.
- **teilweise ungültig**: Einzelne Felder oder Einträge sind ungültig und gelten als nicht gesetzt; die Seite nennt sie. Dazu zählt „veröffentlicht“ ohne `release_date`.
- **ungültig**, mit einem Grund aus einer geschlossenen Menge: `unreadable` (nicht lesbar oder zu groß), `no-frontmatter`, `invalid-yaml`, `newer-schema` (`schema_version` größer als 1), `invalid-version` (fehlt oder ist kein SemVer nach Festlegung 5), `version-mismatch` (Version ungleich Dateiname). Ein ungültiges Release steht in der Liste mit seinem Grund und lässt sich nur öffnen, nicht bearbeiten.

### Status als Wort

| Kennung | Deutsch | Englisch | Fortschritt aus |
|---|---|---|---|
| `planned` | geplant | planned | lebendigem Umfang |
| `in-progress` | in Arbeit | in progress | lebendigem Umfang |
| `released` | veröffentlicht | released | `shipped` |
| `cancelled` | abgesagt | cancelled | lebendigem Umfang |

## Nicht in diesem Bereich

- Pakete bauen, Tags setzen, GitHub-Releases anlegen: Das tut weiter `pakete.yml` (`release-workflow`); dieser Bereich löst es nur aus und zeigt den Stand (D19).
- Das Changelog der Pakete (`release-workflow/05`); der Entwurf der Release Notes gehört hierher (D20).
- Eine freie Fläche mit Positionen, Notizen und Pfeilen (D14; Epic Whiteboards).
- Felder in Tickets oder `spec.md` für Releases (D3, ADR 0042).
- Ein veröffentlichtes Release in der Oberfläche wieder öffnen (D9).
- Ein eigener Ribbon-Bereich (D6).

## Nächstes Inkrement: Release am Ticket

Vorschlag vom 2026-12-25 nach dem Merge des ersten Inkrements; der Nutzer hat ihn noch nicht entschieden. Die Pipeline (D28, Ticket 13) wartet weiter, deshalb ist dies das nächste Inkrement, das sich bauen lässt.

- **D33 Release am Ticket (Vorschlag).** Die Karte auf dem Board und die Ticketdetails nennen das Release eines Tickets: offene mit Version als Plakette, veröffentlichte als „ausgeliefert in 0.1.0“. Die Zuordnung wird aus den Release-Dateien gelesen, über das Ticket selbst, sein Feature oder dessen Epic; Tickets und `spec.md` bekommen weiter kein Feld (D3). Aus den Ticketdetails lässt sich ein Ticket in ein offenes Release einplanen oder herausnehmen, mit Diff vor dem Schreiben (D8); das Board lässt sich nach einem offenen Release filtern. Nicht vorgeschlagen: ein Feld im Ticket; Einplanen von der Karte aus per Ziehen.

Daneben stehen Tickets für den Nachschliff des ersten Inkrements (14 bis 22): Grenzen, die beim Bau und in den Gegenlesungen aufgefallen sind, und Stellen, die der Nutzer noch entscheidet (18, 19, 22). Ticket 21 räumt nur Stile auf und nennt deshalb keine Anforderung. Festlegung 11 sagt seither wie der Code, dass der Abschnitt der Release Notes auch an einer Überschrift höherer Ebene endet.

## Offen für später

1. **Anbindung an die Pipeline** (D28, Ticket 13): ob Tag und Commit des Release-Entwurfs in die Release-Datei kommen, und wie die App einen Workflow startet (heute liest und wiederholt sie nur Läufe eines Pull Requests).
2. **Release am Ticket**: als nächstes Inkrement vorgeschlagen (D33, Tickets 23 bis 25).

## Tickets

[issues/](issues/)

- [01](issues/01-clickdummy-releases-ansicht.md) Clickdummy der Releases-Ansicht
- [02](issues/02-modell-und-lesen-der-release-dateien.md) Modell und Lesen der Release-Dateien
- [03](issues/03-hauptprozess-liest-beobachtet-und-schreibt-releases.md) Hauptprozess liest, beobachtet und schreibt Releases
- [04](issues/04-releases-ansicht-im-feature-backlog.md) Releases sehen: Bahnen, „Abgeschlossen“, Seite, „Neues Release …“
- [07](issues/07-einplanen-auf-der-planungsflaeche.md) Einplanen auf der Planungsfläche
- [08](issues/08-seite-eines-releases-bearbeiten.md) Seite eines Releases bearbeiten, Risiken
- [09](issues/09-neues-ticket-im-release.md) „Neues Ticket …“ im Release
- [10](issues/10-freigabe-mit-kriterien.md) Freigabe mit Kriterien
- [05](issues/05-veroeffentlichen-mit-shipped.md) Veröffentlichen mit offenem Umfang und `shipped`
- [11](issues/11-release-notes.md) Release Notes
- [12](issues/12-nachbeobachtung.md) Nachbeobachtung
- [13](issues/13-pipeline.md) Pipeline (wartet auf `release-workflow/04`)
- [06](issues/06-erstes-release-0-1-0.md) Erstes Release 0.1.0 aus `release/spec.md`

Nachschliff und nächstes Inkrement (Folge-PR):

- [14](issues/14-veroeffentlichen-ziel-und-fehlende-eintraege.md) „Veröffentlichen …“: Ziel und fehlende Einträge
- [15](issues/15-neues-ticket-mit-beschreibung.md) „Neues Ticket …“ im Release mit Beschreibung
- [16](issues/16-summen-im-backlog-der-planungsflaeche.md) Summen im Backlog der Planungsfläche
- [17](issues/17-ungueltige-eintraege-bleiben-beim-schreiben.md) Ungültige Einträge einer Liste gehen beim Speichern verloren (Fehler)
- [18](issues/18-bahnen-im-schmalen-feld.md) Bahnen im schmalen Feld (wartet auf den Nutzer)
- [19](issues/19-freigabe-eines-veroeffentlichten-releases.md) Freigabe eines veröffentlichten Releases (wartet auf den Nutzer)
- [20](issues/20-planungsflaeche-auf-touch-pruefen.md) Planungsfläche auf einem Touch-Gerät prüfen
- [21](issues/21-stile-der-release-ansichten-aufraeumen.md) Stile der Release-Ansichten aufräumen
- [22](issues/22-abweichungen-vom-clickdummy-durchsehen.md) Abweichungen vom Clickdummy durchsehen
- [23](issues/23-release-an-karte-und-ticketdetails.md) Release an Karte und Ticketdetails
- [24](issues/24-aus-den-ticketdetails-einplanen.md) Aus den Ticketdetails einplanen
- [25](issues/25-board-nach-release-filtern.md) Board nach Release filtern
