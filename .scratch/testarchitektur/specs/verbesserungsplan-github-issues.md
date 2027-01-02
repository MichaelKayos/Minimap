# Verbesserungsplan aus den GitHub-Issues

Stand 30.12.2026 · Profil: standard · Folgt auf [Teststufen](teststufen.md) (A9) und Ticket [98](../issues/98-nachtlauf-gruen-bekommen.md)

## Problem

Am 30.12.2026 waren 30 Issues offen. 27 davon tragen das Label `nachtlauf`, eines `e2e-zeiten`, zwei hat ein Mensch geschrieben. 20 beschrieben etwas, das die letzten Läufe nicht mehr zeigen. Zwischen ihnen fielen die Fälle nicht auf, hinter denen ein Fehler der App stecken kann.

## Ziel

| Messgröße | Heute | Ziel |
| --- | --- | --- |
| Offene Issues ohne laufende Arbeit | 30 vor der Triage | 0 |
| Grüne geplante Nachtläufe hintereinander | 0 von den letzten 10 | 3 (Ticket 98) |

## Umfang

Die zehn Issues, die offen bleiben, und zwei Vorschläge, damit sich der Stapel nicht wieder bildet. Nicht enthalten: neue Funktionen.

## Reihenfolge

Zuerst, was Nutzer trifft, dann was den Nachtlauf rot macht. „Belegt“ steht im Protokoll oder im Code, „vermutet“ ist noch nicht nachgestellt.

| Paket | Issues | Worum es geht | Ticket |
| --- | --- | --- | --- |
| **1** | #420, #421, #422 | Der Kern ohne Fenster endet unter macOS nicht wie erwartet | neu |
| **2** | #104 | Der Datei-Explorer zeigt ein leeres Panel | neu |
| **3** | #316 | Der Rauchtest im Browser reißt seine Zeitgrenze | neu |
| **4** | #299 | Ein Socket-Fehler des ConPTY-Helfers gilt als Fehler | [90](../issues/90-conpty-helfer-verschluckt-socket-fehler.md) |
| **5** | #382 | „Ticket prüfen“ wackelt unter macOS | [87](../issues/87-ticket-pruefen-wackelt-unter-macos.md) |
| **6** | #411 | Mutationstests scheitern an einem Größentest | neu |
| **7** | #397 | Behebung für die Handyseite unter Windows nachweisen | keins nötig |
| **offen** | #374 | „Bugfix Session template“ hat keinen Text | erst nach Rückfrage |

## Anforderungen

- **A1** · muss · Schließt das Terminal, endet der Kern unter macOS, wenn keine Arbeit ihn hält; `app.quit()` von anderer Seite meldet jedes Mal, was ihn hält · Quelle: #420, #421, #422
- **A2** · muss · Der Explorer zeigt nie ein leeres Panel ohne Wort: Er lädt, ist leer oder nennt den Grund, und holt eine verlorene Anfrage selbst nach · Quelle: #104
- **A3** · muss · Der Rauchtest im Browser wird auch auf einem langsamen Runner fertig, ohne dass ein Fall wegfällt · Quelle: #316
- **A4** · muss · Ein Socket-Fehler beim gescheiterten oder erneuten Anhängen lässt keinen Fall scheitern; ein echter Fehler des Helfers bleibt einer · Quelle: #299
- **A5** · muss · Die Ursache von „Prüfchat nicht verfügbar“ ist benannt und behoben · Quelle: #382
- **A6** · muss · Der Mutationslauf prüft `src/shared/workflows/file.ts`, ohne am Größentest zu scheitern · Quelle: #411
- **A7** · muss · Die vollen Unit-Tests unter Windows sind in einem Wochenlauf grün · Quelle: #397
- **A8** · soll · Ein Issue des Nachtlaufs bleibt nicht offen, wenn sein Fall nachweislich wieder grün ist · Quelle: Triage
- **A9** · soll · Ein Clickdummy, der die Probe „Entfernen“ bricht, fällt im Pull Request auf statt nachts · Quelle: #403

## Pakete

### 1. Kern ohne Fenster unter macOS

- **Belegt:** Am 27.12. war der Teil mit diesen Fällen grün, am 29.12. lief macOS nicht zu Ende, am 30.12. ([Lauf 52654025927](https://github.com/MichaelKayos/Minimap/actions/runs/52654025927)) waren alle drei rot. #420 und #422 scheiterten auch einzeln, #421 war einzeln grün.
- #420: Nach `app.quit()` von anderer Seite kommt die zweite Meldung „Kern läuft weiter“ nicht. #422: Nach dem Schließen des Terminals ist die Tür des Kerns noch 30 s offen. #421: `minimap stop` endet mit 1 statt 0.
- **Vermutet:** Eine Änderung zwischen `6d46a030` und `29965edf` am Beenden oder an der Auskunft über Sessions. Ticket [114](../issues/114-kern-endet-nicht-beim-schliessen-des-terminals.md) beschreibt Ähnliches unter Windows; ob es dieselbe Ursache hat, ist offen.
- **Schritte:** Trace der Wiederholung lesen, den Commit eingrenzen, dann in der App beheben. Keine längere Frist.

### 2. Leeres Panel im Datei-Explorer

- **Belegt:** Solange der Inhalt der Wurzel nicht da ist, zeichnet der Baum keine Zeile und kein Wort (`src/renderer/src/stores/explorer.ts`, `addFolder`). Kommt er nie, bleibt das Panel leer.
- **Vermutet**, wie es dazu kommt: Der Hauptprozess verwirft `showFolders` still, wenn das Fenster noch keiner Umgebung zugeordnet ist (`src/main/ipc/routes/explorer.ts`), und die Oberfläche fragt nicht nach. Oder die gemessene Höhe des Baums bleibt 0.
- **Schritte:** Beide Wege mit einem Test nachstellen, den zutreffenden beheben, den Ladezustand mit `LoadingNotice` zeigen.

### 3. Rauchtest im Browser

- **Belegt:** In der Nacht zum 30.12. scheiterte kein Fall. Der Schritt lief nach 152 bestandenen Fällen in seine Grenze von 20 Minuten; am 29.12. brauchte er 14,5 Minuten und war grün.
- **Schritte:** Chromium und WebKit in zwei Jobs nebeneinander laufen lassen. Preis: ein zweiter macOS-Runner je Nacht. Die Grenze nur anzuheben verschiebt das Problem.

### 4. ConPTY-Helfer

- **Belegt:** Im Wochenlauf vom 27.12. unter Windows 2 von 5 Durchgängen rot. Alle Schritte des Falls bestehen, nur der Eintrag im Protokoll lässt ihn scheitern.
- **Schritte:** Ticket 90 bauen; es ist zum Bau frei.

### 5. „Ticket prüfen“ unter macOS

- **Belegt:** Nachts rot am 26. und 27.12., im Wochenlauf 1 von 4, am 30.12. grün. Der Chat zeigt „Prüfchat nicht verfügbar“. Eine Behebung gab es nicht.
- **Schritte:** Ticket 87: Ursache zuerst. Der Zustand kann auch Nutzer treffen.

### 6. Mutationstests

- **Belegt:** Der Test „ein Bündel nur zum Lesen einer Datei bleibt unter 80 KB minifiziert“ (`tests/unit/shared/workflows/file.test.ts`) misst 81.144 Bytes, nachdem Stryker die Datei mit Mutanten versehen hat.
- Grün am 30.12. beweist nichts: Eine gescheiterte Datei kommt erst wieder dran, wenn sie oder ihre Tests sich ändern (Ticket [106](../issues/106-stryker-nachts.md)).
- **Schritte:** Den Größentest in eine eigene Datei legen, die der Mutationslauf nicht wählt. In `npm test` bleibt er.

### 7. Handyseite unter Windows

- **Belegt:** Einziger roter Test im Wochenlauf vom 27.12. war `phone-bundle.test.ts`. `404080266a` behebt das Ziel auf einem anderen Laufwerk, ein voller Lauf unter Windows steht seitdem aus.
- **Schritte:** Den Wochenlauf vom Sonntag, 3.1.2027, abwarten. Ist er für diesen Test grün, ist #397 erledigt.

### Damit der Stapel nicht wiederkommt

Beides ist ein Vorschlag und braucht eine Entscheidung.

- **A8:** „Nachtlauf melden“ kommentiert ein Issue, wenn sein Fall in drei Läufen desselben Systems lief und grün war, und schließt es. Übersprungene und abgebrochene Jobs zählen nicht.
- **A9:** Die Probe „Entfernen“ läuft auch im Pull Request, wenn sich ein Clickdummy unter `.scratch/*/prototype/` ändert, und nur für die Erweiterungen, die er importiert. Zweimal hintereinander war ein Clickdummy der Grund (Kontakte, Eingabefeld).

## Geschlossen in der Triage

| Issues | Grund |
| --- | --- |
| #251, #320, #360 bis #365 | Beispieldaten der Browser-Tests ergänzt (`7370b58926`, `3f0d9a0d2d`); am 29.12. alle Fälle in Chromium und WebKit unter macOS grün. Unter Windows steht der Nachweis bis zum nächsten Wochenlauf aus |
| #354, #355 | Der Helfer wartet nach dem Neustart auf den zurückgeholten Tab (`7edc089022`); seitdem nicht mehr rot |
| #366 | Die Journey wartet auf den gemerkten Tab (`e0846e7493`); am 29.12. unter Linux und Windows, am 30.12. auf allen drei Systemen grün |
| #403 | Clickdummy des Eingabefelds der Inbox zugeordnet (`6fe8949858`); Probe am 30.12. grün |
| #350 | `TicketChanges.test.ts` scheiterte einmal; im vollen Windows-Lauf vom 27.12. grün |
| #127, #128, #158, #254 | Behoben mit den Tickets 85 und 98, 82, 81, 84; seitdem nicht mehr rot |
| #283 | Test angepasst (Ticket 93); im Wochenlauf vom 27.12. grün |
| #270 | Einmal rot am 20.12.; die Stufe `real` unter Windows war danach in jedem Nachtlauf grün, in dem sie lief. Die Ursache ist nicht benannt |
| #375 | Die Teile liegen im Nachtlauf vom 30.12. nur noch 4 % auseinander |

Scheitert ein Fall wieder, legt der Nachtlauf von selbst ein neues Issue an.

## Offene Fragen

- #374: Welcher Fehler an den Session-Vorlagen ist gemeint? Das weiß MichaelKayos.
- A8 und A9: bauen oder nicht?

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
