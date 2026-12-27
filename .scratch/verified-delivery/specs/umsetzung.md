# Umsetzung auf PR #68

Die 35 freigegebenen Aufgaben wurden direkt auf dem PR umgesetzt. V25 bleibt beim Menschen. Für die Abnahme gelten [Q1–Q78](../spec.md) und der [Clickdummy](../prototype/prueffluss/README.md).

## Prüfung vom 15.12.2026

Geprüfter Stand `072bc280f` einschließlich `origin/main` bis `87c238eef`. Alle 230 Kriterien der 35 Aufgaben wurden anhand von Implementierung, Tests und den Korrekturen zur unabhängigen Review geprüft. Der Status bleibt `ready-for-agent`. Die Entscheidung über die Abnahme steht aus.

| Prüflauf | Ergebnis |
| --- | --- |
| `npm run check` | 14.130 Tests bestanden, 40 übersprungen. Typen, Lint, Build, Größenlimit und Qualitätsprüfung bestanden. |
| `npm run quality:change -- --base origin/main` | 496 geänderte Dateien, keine blockierenden Befunde. Fallow gibt zusätzliche Hinweise zu CSS-Selektoren und dynamischen Klassen. |
| `npm run build:e2e` und `node tests/e2e/run.mjs --stage=fake` | 259 bestanden, einer übersprungen. |

Frühere Läufe scheiterten unter anderem am alten Import von `ReviewContext` (TS2305), an `max-lines` (403 statt 400), der fehlenden Änderungszeit im Dateitest, einem veralteten Test für das Backlog ohne Epics und an der Komplexität einzelner Funktionen. Die Abschlussläufe enthalten die Korrekturen. Unter Last gab es Zeitüberschreitungen und einen Fehler beim Aufräumen eines temporären Inbox-Ordners (`ENOTEMPTY`). Die Tastenkürzel-Tests bestanden nach Wiederholung unverändert. Die E2E-Fälle warten jetzt auf Dialogende und das erste Studio-Bild, stellen den Inbox-Filter ein und verwenden den ursprünglichen Prüfplan. Die parallele Session bleibt vor einem unbeabsichtigten Start geschützt.

## Stand je Ticket

| Ticket | Welle | Ergebnis | Umsetzung | Commits |
| --- | ---: | --- | --- | --- |
| [A01 · ADR: Zeilen-Diff zum Prüfen, nur lesend](../../aenderungen-pruefen/issues/01-adr-diff-zum-pruefen.md) | 1 | Verify | Codex | `a043a108b` |
| [V03 · Beleg je Abnahmekriterium im Ticket](../../verified-delivery/issues/03-beleg-je-kriterium.md) | 1 | Verify | Codex | `231e7cdae`, `38c35acdb`, `330bb0572` |
| [A02 · Diff einer Datei am Port lesen](../../aenderungen-pruefen/issues/02-diff-einer-datei.md) | 2 | Verify | Codex | `b6c25ce49` |
| [V06 · Review gibt ein Urteil, statt das Ticket zu schließen](../../verified-delivery/issues/06-review-gibt-urteil.md) | 2 | Verify | Codex | `512416a22` |
| [V15 · Ursprünglichen Auftrag beim Start sichern](../../verified-delivery/issues/15-auftragsstand.md) | 2 | Verify | Codex | `602215cd9`, `a1634ded2` |
| [V16 · Prüfplan je Kriterium festlegen](../../verified-delivery/issues/16-pruefplan.md) | 2 | Verify | Codex | `c98fd9bff` |
| [V27 · Belegstatus und Entscheidungsmodell](../../verified-delivery/issues/27-entscheidungsmodell.md) | 2 | Verify | Codex | `14715e734` |
| [A03 · Diff-Ansicht im Feld](../../aenderungen-pruefen/issues/03-diff-ansicht-im-feld.md) | 3 | Verify | Codex | `c63de75aa`, `9ca7e02a2` |
| [V13 · Gültigkeit je Beleg bestimmen](../../verified-delivery/issues/13-belege-weiterverwenden.md) | 3 | Verify | Codex | `a02d89eba` |
| [V26 · Technischen Schreibschutz für Review durchsetzen](../../verified-delivery/issues/26-review-schreibschutz.md) | 3 | Verify | Codex | `897cf7886` |
| [A04 · Änderungen eines Tickets öffnen](../../aenderungen-pruefen/issues/04-aenderungen-eines-tickets.md) | 4 | Verify | Codex | `fb719efa4` |
| [A05 · Prüfnotizen und Entwürfe lokal speichern](../../aenderungen-pruefen/issues/05-pruefnotizen.md) | 5 | Verify | Codex | `8036fe33b` |
| [A06 · Dateien filtern und einzeln akzeptieren](../../aenderungen-pruefen/issues/06-dateien-akzeptieren.md) | 5 | Verify | Codex | `92948547b` |
| [V04 · Eigene Prüfseite für die Abnahme](../../verified-delivery/issues/04-abschnitt-abnahme.md) | 6 | Verify | Codex | `220302f7d`, `c14e2edd5`, `caf51692b` |
| [V20 · Inbox-Einträge ohne Zustellung](../../verified-delivery/issues/20-inbox-pruefereignisse.md) | 6 | Verify | Codex | `a10295f25` |
| [A07 · Ticket- und Zeilennotizen auf der Prüfseite](../../aenderungen-pruefen/issues/07-notizen-im-diff.md) | 7 | Verify | Codex | `15a3b5b72`, `5128dd866`, `687113107` |
| [P01 · Abschnitt „Zu prüfen“ im Feature Backlog](../../pruefliste/issues/01-abschnitt-zu-pruefen.md) | 7 | Verify | Codex | `d973ca187`, `6b21ef663`, `9fe36a2a4` |
| [V07 · Runbook für die Auslieferung eines Tickets](../../verified-delivery/issues/07-runbook.md) | 7 | Verify | Codex | `a130c4f79`, `52eb85dba` |
| [V09 · Unabhängige Review nach der Umsetzung](../../verified-delivery/issues/09-unabhaengige-review.md) | 7 | Verify | Codex | `6cc7c03cd` |
| [V10 · Prüfung direkt am Kriterium wiederholen](../../verified-delivery/issues/10-pruefung-wiederholen.md) | 7 | Verify | Codex | `ede735204` |
| [P02 · „n zu prüfen“ am Reiter und Chip „zur Prüfung“ an der Session](../../pruefliste/issues/02-zahl-und-chip.md) | 8 | Verify | Codex | `bd671d4b2` |
| [V05 · Abnehmen und Zurückgeben](../../verified-delivery/issues/05-abnehmen-und-zurueckgeben.md) | 8 | Verify | Codex | `91f2ce442`, `adb475120` |
| [V14 · Änderungen ohne Zuordnung prüfen](../../verified-delivery/issues/14-aenderungen-ohne-zuordnung.md) | 8 | Verify | Codex | `dbc759160`, `3eca9ccac` |
| [V24 · Freigegebene Prüfungen vor der Abnahme starten](../../verified-delivery/issues/24-hintergrundpruefungen.md) | 8 | Verify | Codex | `cdef8575b` |
| [V08 · Ein Inbox-Chat für alle Prüfnotizen eines Tickets](../../verified-delivery/issues/08-pruefchat.md) | 9 | Verify | Codex | `64609dd8e`, `991d30b50`, `f16fc09d2` |
| [V11 · Zuverlässigkeit von Nachweisen lokal auswerten](../../verified-delivery/issues/11-lokaler-rueckblick.md) | 9 | Verify | Codex | `a316ea895`, `9d0611873` |
| [V17 · Geführte Einzelprüfung und manuelles Urteil](../../verified-delivery/issues/17-gefuehrte-pruefung.md) | 9 | Verify | Codex | `58c85fbc5`, `d79a2a775`, `5e8c2b882` |
| [V21 · Prüfstand bei Rückgabe sichern](../../verified-delivery/issues/21-rueckgabestand.md) | 9 | Verify | Codex | `44dc4d155`, `c7bdc380a`, `9d0611873` |
| [V18 · Belege und Dateien an Prüfpunkten](../../verified-delivery/issues/18-pruefanhaenge.md) | 10 | Verify | Codex | `f0bf4680e`, `bb7066cd6`, `b683982a4` |
| [V23 · Entwurf und Umsetzung im Studio vergleichen](../../verified-delivery/issues/23-studio-vergleich.md) | 10 | Verify | Codex | `2016ae09b` |
| [V19 · Verknüpften Bug aus einem Prüfpunkt erstellen](../../verified-delivery/issues/19-bug-aus-pruefung.md) | 11 | Verify | Codex | `925191523`, `034713c88`, `fac134082` |
| [V22 · Nacharbeitsauftrag aus der Prüfung zusammenstellen](../../verified-delivery/issues/22-nacharbeitsauftrag.md) | 12 | Verify | Codex | `b5e8c2c84`, `562632f93`, `0172b8ecb`, `ac7c59c2d` |
| [V12 · Seit deiner letzten Prüfung](../../verified-delivery/issues/12-wiederpruefung.md) | 13 | Verify | Codex | `a9e81d0b7`, `7592e1693`, `87cd5b5ea` |
| [V28 · Schnellabnahme mit Rücknahme](../../verified-delivery/issues/28-schnellabnahme.md) | 14 | Verify | Codex | `696c3ffc9`, `686445be2`, `8484dc038` |
| [P03 · Geführte Prüfserie über mehrere Tickets](../../pruefliste/issues/03-pruefserie.md) | 15 | Verify | Codex | `aaef03cda`, `e71072caa`, `22767b1c8` |

## Integration und manuelle Prüfung

- `294aa6ec7` bindet die Prüfliste an die neue Seitenleiste aus `main` (`6c1711875`) an. Die Inbox und das angedockte Terminal teilen sich den rechten Bereich.
- Live mit einem separaten Beispielordner bei 1030 und 1280 Pixeln geprüft. Vom Backlog über „Zu prüfen“ alle vier Reiter geöffnet, die geführte Prüfung gestartet und den Rückgabedialog aufgerufen. Prüfnotizen und Runbook behalten dieselbe Aktionsposition.
- Bei der Abnahme mit eigenem Worktree die Datei akzeptieren, den Erfolg am selben Ort kontrollieren und bewusst zur nächsten Datei wechseln. Einen offenen Notizentwurf mit Anhang zurückgeben und den verknüpften Prüfchat in der Inbox kontrollieren.
- Die unabhängige Review ist standardmäßig aus. Die Tests verwenden einen simulierten Anbieter. Einen echten Lauf mit technisch schreibgeschütztem Profil separat prüfen.
- Der Studio-Abgleich braucht eine freigegebene Quelle im passenden Worktree. Die Zuordnung wurde mit Testdaten geprüft. Eine beliebige Vorschau-URL reicht als Nachweis nicht aus.
- Nach einem Neustart werden automatisierte Belege erneut geprüft. Bei binären, sehr großen oder unlesbaren Änderungen bleibt der Diff als unvollständig erkennbar.

## Letzte Entwurfsrunde

Im [Clickdummy](../prototype/prueffluss/clickdummy.html) zeigt die linke Leiste im Backlog die Features mit offenen Prüfungen. Im Ticket wechselt sie zur Prüfliste mit Status und aktueller Auswahl. Ein erneuter Klick auf das gewählte Ticket erhält den Reiter. Der Link „Feature Backlog“ führt zurück. Die App übernimmt den Wechsel aus dem Entwurf (`3c3c3c661`). Im Backlog öffnet der Featurename weiterhin das Board. Der Pfeil daneben klappt die Prüftickets auf. Mit Pfeil rechts und links lässt sich die Gruppe an der Tastatur öffnen und schließen. Nach der Entscheidung bleibt das aktuelle Ticket bis zum Wechsel sichtbar und zählt nicht mehr als offen.

Der Nutzertest [V25](../issues/25-nutzertest.md) bleibt separat. Für ihn prüfen, ob der Wechsel zwischen Feature- und Ticketliste verständlich ist und wie schnell man nach einem Ticketwechsel den Prüfstand wiederfindet.
