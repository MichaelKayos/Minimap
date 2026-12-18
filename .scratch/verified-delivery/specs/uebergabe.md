# Übergabe des Epics „Prüfen und Abnehmen“

Freigabe am 15.12.2026 für PR #68. Referenz ist der [abgenommene Clickdummy](../prototype/prueffluss/README.md) aus Commit `1107a36f1`. Maßgeblich sind [Q1–Q78](../spec.md). Die Entscheidung gilt für 35 Aufgaben. Die beiden abgeschlossenen Tickets V01 und V02 gehören nicht zur Warteschlange. Der Nutzertest V25 läuft separat.

Die [Umsetzung auf PR #68](umsetzung.md) ersetzt den hier geplanten Start durch den Autopiloten. Die ursprüngliche Reihenfolge bleibt zur Nachverfolgung erhalten.

## Ursprünglicher Startplan

Erst nach regulärem Merge und einem aktuellen Checkout des Zielordners in Minimap starten. In „Alle Sessions“ den Autopiloten für diesen Ordner prüfen, als Auswahl das Epic „Prüfen und Abnehmen“ und als Auslöser die Spalte Ready verwenden. Die Freigabe der Tickets ändert die lokalen Einstellungen nicht. Bei einer offenen Auswahl können auch andere Epics zum Zug kommen.

Die Tabelle ist eine Momentaufnahme. A steht für Änderungen prüfen, P für Prüfliste, V für Verified Delivery. Die Ticketdateien sind die verbindliche Quelle. Ready kennzeichnet die Freigabe. Die Spalte allein löst keine Abhängigkeit auf. Laut `src/shared/autopilot/queue.ts` sortiert Minimap zuerst nach Epic, dann nach Feature und Nummer. Lediglich im Hauptordner erledigte Blocker zählen. Nach der Umsetzung bleibt jede Aufgabe in Verify, bis die geprüfte Fassung übernommen und der Blocker im Hauptordner geschlossen wurde.

**Zuerst verfügbar** sind A01 und V03. Bei einem freien Platz kommt A01 zuerst. Die weiteren Gruppen zeigen den frühesten Durchlauf, wenn jeweils alle Aufgaben der vorherigen Gruppe übernommen und geschlossen sind. Unabhängige Aufgaben müssen nicht auf den Rest einer Gruppe warten.

1. A01, V03
2. A02, V06, V15, V16, V27
3. A03, V13, V26
4. A04
5. A05, A06
6. V04, V20
7. A07, P01, V07, V09, V10
8. P02, V05, V14, V24
9. V08, V11, V17, V21
10. V18, V23
11. V19
12. V22
13. V12
14. V28
15. P03

## Gemeinsame Prüfwege

- Vor Änderungen `docs/architecture.md` und das passende Rezept in `docs/howto/` lesen. Eine Aufgabe implementiert nur ihre eigenen Kriterien. Bei einer geteilten Oberfläche baut das spätere Ticket die Integration. Vorher kein Platzhalter, der Erfolg oder Vollständigkeit suggeriert.
- Die Implementierung verwendet englische Bezeichner, beide Sprachkataloge, typisierte Resultate und Valibot an gespeicherten oder externen Grenzen. Neue Daten nach Umgebung und Ticket trennen. Schemafehler, fehlende Berechtigung und geänderte Fassungen dürfen keine positive Bestätigung erzeugen.
- Tests unter `tests/unit/` spiegeln den Quellpfad. Adapter verwenden Fakes und neutrale Daten unter `fixtures/`. Mindestens den beschriebenen Normal- und Fehlerfall belegen. Interaktionen in Edge oder der Live-App mit Fake-Daten nachstellen. Keine echten Zustellungen, Deployments oder Starts in laufenden Nutzersessions. Auf dem Weg nach Verify die Regeln für `npm run check`, `npm run quality:change`, E2E und Belege aus AGENTS.md und dem Issue-Tracker beachten.
- Für UI-Arbeit Referenzzustände aus dem [README](../prototype/prueffluss/README.md) reproduzieren. Bei 1280 × 900 und 850 × 650 die aktive Aktion per Tastatur erreichen. Bei schmaler Fläche bleiben die Inhalte erreichbar, der Code darf innerhalb des Diffs scrollen. Screenshots und Dialoge der Demo sind Beispieldaten.

## Schnittstellen zwischen den Arbeitspaketen

- **Git und Dateien.** Die in der Basis bereits vorhandenen Ports, `src/shared/git/worktree-details.ts`, `diff-lines.ts`, GitDiffPane und GitDiffTable verwenden. A04 liefert die einbindbare Ansicht vor V04. A06 hält die persönliche Auswahl von der Ticketentscheidung getrennt. A05 stellt das Modell vor dem Editor A07 bereit.
- **Prüfseite.** V03 liefert die Belege, V06 liest das Urteil, V15 sichert den Originalauftrag und V27 vereinheitlicht Status und Zähler. V04 integriert sie. P01 öffnet die Seite, V05 ergänzt die Entscheidung, V07 das Runbook, A07 die Notizen und V17 die Führung. Die späteren Module fügen ihren jeweiligen Befund in die bestehende Übersicht ein. Ein fehlender Prüfschritt zählt nicht als Erfolg.
- **Speicherung.** Für V07 eine UTF-8-Begleitdatei `issues/runbooks/<NN>.json` beim Ticket verwenden. Version, stabile Schritt-ID, Art, Name, Referenz, Umgebung, Befehl, Details und manueller Status werden validiert. Reihenfolge ist die Array-Reihenfolge. Keine Ticketdatei für einen Schritt erzeugen. Das Öffnen eines geschlossenen Tickets ändert keine Spalte.
- **Anhänge.** V18 speichert die Datei sofort relativ zum Feature unter `issues/assets/`, mit konfliktfreiem Namen und ohne vorhandene Dateien zu überschreiben. Für Bildvorschauen gelten `src/shared/workflow/images.ts` und die Bildgrenzen des Trackers. Sonstige Anhänge als nicht ausführbaren Download behandeln, gleiche Größenprüfung pro Datei. Bei Ablehnung Grund zeigen. Die Verweise im Auftrag bleiben relativ. Kein automatisches Stage, Commit oder Push durch die Anwendung. V19 und V22 verwenden dieselben Assets.
- **Nachrichten.** V20 führt die lokalen Prüfereignisse getrennt von `src/shared/agent-inbox/model.ts` mit dessen Empfängerpflicht. Keine adressierte Leernachricht. V08 bindet das Journal an die Inbox an. V21 sichert die Historie lokal, V22 übergibt nur die bestätigte Auswahl und bei ausdrücklicher Wahl den gesamten damaligen Chat. Nicht verfügbare lokale Quellen kenntlich machen. V12 trennt spätere Antworten davon.
- **Prüfungen.** V16 definiert den Plan. V10 wiederholt freigegebene Prüfungen, V23 stellt zwei Fassungen im Studio gegenüber, V24 nutzt denselben Ausführungsweg ohne neue Rechte. V26 prüft die technische Grenze vor V09. Keine Ausführung im Namen der unabhängigen Review, wenn der Schreibschutz nicht durchgesetzt werden kann.
- **Abschluss.** V05 liefert die gesicherte Einzelentscheidung. V28 ergänzt den schnellen Weg und seine Rücknahme. P03 verwendet die gleichen Aktionen pro Ticket. V25 untersucht die Verständlichkeit unabhängig von der Umsetzung.

## Nutzertest

Fünf Personen starten einzeln im [Backlog](../prototype/prueffluss/clickdummy.html). Zwischen Durchläufen die Demo neu laden. Keine vorsagenden Hinweise geben.

1. „Welche Arbeit wartet auf deine Entscheidung? Öffne die Diff-Ansicht im Feld.“
2. „Prüfe, ob das Ergebnis dem Auftrag entspricht. Zeige, worauf du deine Entscheidung stützt.“
3. „Nimm die Arbeit ab oder gib sie mit den nötigen Informationen zurück. Erkläre, was als Nächstes passiert.“
4. „Unterbrich ein weiteres Ticket und setze deine Prüfung fort.“

Nur für die Moderation gilt als eingebauter Fehler, dass der Modus „Datei“ beim Dateiwechsel auf „Diff“ zurückspringt. Pro Person anonymisiert Fund, sichere Entscheidung in der App, Hilfebedarf und übersehene Punkte notieren. Erfolg nach Q8 bedeutet beides bei mindestens vier Personen. Ergebnisse in V25 dokumentieren. Eine Simulation ersetzt keine Teilnahme.

## Ticketliste bei Übergabe

| Ticket | Typ | Abhängig von | Ziel | Prüfumfang |
|---|---|---|---|---|
| [A01](../../aenderungen-pruefen/issues/01-adr-diff-zum-pruefen.md) | task | V02 | Autopilot | ADR: Zeilen-Diff zum Prüfen, nur lesend |
| [A02](../../aenderungen-pruefen/issues/02-diff-einer-datei.md) | task | A01 | Autopilot | Diff einer Datei am Port lesen |
| [A03](../../aenderungen-pruefen/issues/03-diff-ansicht-im-feld.md) | task | A02 | Autopilot | Diff-Ansicht im Feld |
| [A04](../../aenderungen-pruefen/issues/04-aenderungen-eines-tickets.md) | task | A03 | Autopilot | Änderungen eines Tickets öffnen |
| [A05](../../aenderungen-pruefen/issues/05-pruefnotizen.md) | task | A04 | Autopilot | Prüfnotizen und Entwürfe lokal speichern |
| [A06](../../aenderungen-pruefen/issues/06-dateien-akzeptieren.md) | task | A04 | Autopilot | Dateien filtern und einzeln akzeptieren |
| [A07](../../aenderungen-pruefen/issues/07-notizen-im-diff.md) | task | A05, V04 | Autopilot | Ticket- und Zeilennotizen auf der Prüfseite |
| [P01](../../pruefliste/issues/01-abschnitt-zu-pruefen.md) | task | V04 | Autopilot | Abschnitt „Zu prüfen“ im Feature Backlog |
| [P02](../../pruefliste/issues/02-zahl-und-chip.md) | task | P01 | Autopilot | „n zu prüfen“ am Reiter und Chip „zur Prüfung“ an der Session |
| [P03](../../pruefliste/issues/03-pruefserie.md) | task | P01, V28, V12 | Autopilot | Geführte Prüfserie über mehrere Tickets |
| [V01](../../verified-delivery/issues/01-umfang-klaeren.md) | grilling | – | Abgeschlossen | Umfang von Prüfen und Abnehmen klären |
| [V02](../../verified-delivery/issues/02-clickdummy-prueffluss.md) | prototype | V01 | Abgeschlossen | Clickdummy des Prüfflusses |
| [V03](../../verified-delivery/issues/03-beleg-je-kriterium.md) | task | V02 | Autopilot | Beleg je Abnahmekriterium im Ticket |
| [V04](../../verified-delivery/issues/04-abschnitt-abnahme.md) | task | A06, V27, V06, V15 | Autopilot | Eigene Prüfseite für die Abnahme |
| [V05](../../verified-delivery/issues/05-abnehmen-und-zurueckgeben.md) | task | V04, A07 | Autopilot | Abnehmen und Zurückgeben |
| [V06](../../verified-delivery/issues/06-review-gibt-urteil.md) | task | V03 | Autopilot | Review gibt ein Urteil, statt das Ticket zu schließen |
| [V07](../../verified-delivery/issues/07-runbook.md) | task | V04 | Autopilot | Runbook für die Auslieferung eines Tickets |
| [V08](../../verified-delivery/issues/08-pruefchat.md) | task | V20, A07, V05 | Autopilot | Ein Inbox-Chat für alle Prüfnotizen eines Tickets |
| [V09](../../verified-delivery/issues/09-unabhaengige-review.md) | task | V26, V15, V04 | Autopilot | Unabhängige Review nach der Umsetzung |
| [V10](../../verified-delivery/issues/10-pruefung-wiederholen.md) | task | V16, V04 | Autopilot | Prüfung direkt am Kriterium wiederholen |
| [V11](../../verified-delivery/issues/11-lokaler-rueckblick.md) | task | V09, V10, V05 | Autopilot | Zuverlässigkeit von Nachweisen lokal auswerten |
| [V12](../../verified-delivery/issues/12-wiederpruefung.md) | task | V22 | Autopilot | Seit deiner letzten Prüfung |
| [V13](../../verified-delivery/issues/13-belege-weiterverwenden.md) | task | V27, V15 | Autopilot | Gültigkeit je Beleg bestimmen |
| [V14](../../verified-delivery/issues/14-aenderungen-ohne-zuordnung.md) | task | V15, V04, A07 | Autopilot | Änderungen ohne Zuordnung prüfen |
| [V15](../../verified-delivery/issues/15-auftragsstand.md) | task | V03 | Autopilot | Ursprünglichen Auftrag beim Start sichern |
| [V16](../../verified-delivery/issues/16-pruefplan.md) | task | V03 | Autopilot | Prüfplan je Kriterium festlegen |
| [V17](../../verified-delivery/issues/17-gefuehrte-pruefung.md) | task | V05, V15, V07 | Autopilot | Geführte Einzelprüfung und manuelles Urteil |
| [V18](../../verified-delivery/issues/18-pruefanhaenge.md) | task | V17 | Autopilot | Belege und Dateien an Prüfpunkten |
| [V19](../../verified-delivery/issues/19-bug-aus-pruefung.md) | task | V18 | Autopilot | Verknüpften Bug aus einem Prüfpunkt erstellen |
| [V20](../../verified-delivery/issues/20-inbox-pruefereignisse.md) | task | A05 | Autopilot | Inbox-Einträge ohne Zustellung |
| [V21](../../verified-delivery/issues/21-rueckgabestand.md) | task | V05, V15, V20 | Autopilot | Prüfstand bei Rückgabe sichern |
| [V22](../../verified-delivery/issues/22-nacharbeitsauftrag.md) | task | V08, V19, V21 | Autopilot | Nacharbeitsauftrag aus der Prüfung zusammenstellen |
| [V23](../../verified-delivery/issues/23-studio-vergleich.md) | task | V10, V15, A07, V17 | Autopilot | Entwurf und Umsetzung im Studio vergleichen |
| [V24](../../verified-delivery/issues/24-hintergrundpruefungen.md) | task | V10 | Autopilot | Freigegebene Prüfungen vor der Abnahme starten |
| [V25](../../verified-delivery/issues/25-nutzertest.md) | research | V02 | Mensch | Prüffluss mit fünf Personen erproben |
| [V26](../../verified-delivery/issues/26-review-schreibschutz.md) | task | V06 | Autopilot | Technischen Schreibschutz für Review durchsetzen |
| [V27](../../verified-delivery/issues/27-entscheidungsmodell.md) | task | V03 | Autopilot | Belegstatus und Entscheidungsmodell |
| [V28](../../verified-delivery/issues/28-schnellabnahme.md) | task | V08, V14, V24, V17, V12 | Autopilot | Schnellabnahme mit Rücknahme |
