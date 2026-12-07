---
title: "Feinschliff: vom funktionierenden Stand zum fertigen Produkt"
description: "Der Feinschliff räumt Minimap vom funktionierenden Stand zum fertigen Produkt auf: Start, Kacheln, Fehler und Beenden fühlen sich in jedem Zustand fertig an."
---

# Feinschliff: vom funktionierenden Stand zum fertigen Produkt

Stand: 4. Dezember 2026. Grundlage: [review.md](feinschliff-review.md) (Befunde mit Nummern). Tickets: [issues/](../issues/).

## 1. Ziel

Minimap fühlt sich in jedem Zustand fertig an: beim ersten Start, beim Start einer Session, mit zwanzig Sessions, bei Fehlern und beim Beenden. Was die App ausliefert, ist auch das, was geprüft wurde.

**Nicht-Ziele**

- Kein neues Feature außerhalb der Befunde. Kein Editor (Tickets `dateien/11` bis `55` bleiben, wo sie sind).
- Kein Einstellungs-Dialog, kein helles Farbschema (U16). Eigener Plan, wenn gewünscht.
- Kein Installationspaket, keine Signatur (Architektur-Plan Phase 6).
- Kein Umbau der Ordner im Hauptprozess (Architektur-Plan Phase 3). Ticket 20 räumt nur Reste auf.

**Darf nicht passieren**

- Das Terminal unter macOS ändert sich: PTY, Tastatur, Aussehen. Was dort nicht prüfbar ist, steht im Ticket unter „Comments“ als nicht geprüft.
- Ein Kriterium wird abgehakt, ohne dass es gelaufen ist (`docs/agents/issue-tracker.md`).
- Ein Ticket wird übersprungen, ohne dass der Grund im Ticket steht.

## 2. Befund in Kürze

| Bereich | Kern | Tickets |
|---|---|---|
| Ausgelieferter Stand | installiert ist `node-pty` 1.1.0, festgelegt die Beta. Nichts seit dem Beta-Commit ist auf dem ausgelieferten Stand gelaufen. CI startet nicht | 01, 24 |
| PTY-Helfer | ein hängendes Terminal kann unter der Beta alle beenden. Abstürze ohne Grund im Protokoll. Beenden kann einen Prozess ohne Fenster hinterlassen | 02, 03 |
| Start einer Session | Kaltstart zeigt 4 s lang „Starting background service…“. Texte mischen Zeiten. Wiederholen löscht die Schritte. Klick nimmt den Fokus | 04, 05 |
| Kacheln | beim Anhängen leer, nach Fehlern für immer leer. Nach Helfer-Absturz jede Session von Hand | 06 |
| Größe, Schrift, Ausgabe | verlorene Größe beim Anhängen, künstliches Fett, Bündeln und Bremse fehlen | 07, 08 |
| Oberfläche | Striche statt Namen, leere Zustände ohne Erklärung, rohe Fehlertexte, zwei Spalten für zwanzig Sessions, kein Weg mit der Tastatur, keine Meldung im Hintergrund | 10 bis 17 |
| Sicherheit, Robustheit | Links ohne sichtbares Ziel, ausführbare Dateien ohne Rückfrage, `claude` alle 2 s neu aufgelöst | 18, 19 |
| Ordnung | Reste des Umbaus, Lücken bei Tests, Paket doppelt so groß wie nötig, Doku und Tickets veraltet | 20 bis 23 |

## 3. Regeln für die Umsetzung

1. **Reihenfolge wie in Abschnitt 4.** Ticket 01 zuerst: Vorher ist jede Prüfung eine Prüfung der falschen Version.
2. **Ein Commit je Ticket, danach pushen.** Große Tickets dürfen mehrere Commits haben, jeder für sich grün. Nie länger als ein Ticket ohne Push.
3. **Vor jedem Commit:** `npm run check` (entsteht in Ticket 01). Vor jedem Push eines Tickets, das Oberfläche oder Terminal ändert: `npm run test:e2e`.
4. **Mit echtem `claude` prüfen**, wo das Kriterium es sagt: in `D:\Projects\test` (Ordner ist vertraut). Eigene Sessions danach mit `claude stop` beenden.
5. **Ticket schließen** wie in `docs/agents/issue-tracker.md`: abhaken, was gelaufen ist, Status setzen, Abweichungen unter „Comments“.
6. **Grenze zu macOS:** Tastatur, PTY und Aussehen des Terminals bleiben dort, wie sie sind. Werte statt Verzweigungen, je mit Test für macOS. Änderungen an der Oberfläche (Texte, Kacheln, Menüs, Dialoge) gelten auf beiden Systemen. Wer `adapters/platform/darwin*.ts` anfasst, schreibt „nicht auf macOS geprüft“ ins Ticket.
7. **Texte** kommen in den Katalog (`src/shared/i18n`), deutsch und englisch, in drei Formen, wo ein Zustand drei Formen hat.
8. **Entscheidet sich etwas anders als hier**, steht es mit Grund im Ticket. Braucht es den Nutzer, Status `ready-for-human` und weiter mit dem nächsten Ticket.
9. **Am Ende Ticket 25:** Review des fertigen Stands, mit Bericht.

## 4. Tickets und Reihenfolge

| Nr. | Ticket | Größe | Hängt an |
|---|---|---|---|
| 01 | Ausgelieferten Stand herstellen und prüfbar machen | S | – |
| 02 | PTY-Helfer nach der Beta härten | M | 01 |
| 03 | Sauber beenden, nur eine Instanz | S | 01 |
| 04 | Start-Ansicht: Kaltstart, Texte, ruhige Kopfzeile | M | 01 |
| 05 | Aufbau: Wiederholen, Fokus, Vorab-Tippen, Grund zeigen | M | 04 |
| 06 | Kacheln im Aufbau und nach Fehlern | M | 05 |
| 07 | Größe und Schrift | S | 01 |
| 08 | Bündeln und Bremse: messen, dann bauen | M | 02 |
| 09 | Tastatur und Umgebung: der Rest | S | 01 |
| 10 | Namen statt Striche, weniger Leisten | S | – |
| 11 | Erste und leere Zustände, lesbare Fehler | M | – |
| 12 | Raster für viele Sessions | M | 10 |
| 13 | Mit der Tastatur durch die App | M | – |
| 14 | Merken, wenn eine Session dich braucht | S | – |
| 15 | Menü und Fenster unter Windows | S | – |
| 16 | Rückfragen, Symbole und der Dialog „Neue Session“ | M | – |
| 17 | Texte, Gestaltungs-Werte, Barrierefreiheit | M | 04, 16 |
| 18 | Links und Öffnen absichern | M | – |
| 19 | Hauptprozess robuster | M | – |
| 20 | Reste des Umbaus | M | 19 |
| 21 | Tests für die Lücken | M | 05, 06 |
| 22 | Paket schlanker und vollständig | S | 01 |
| 23 | Doku und Tickets wahr machen | M | alle davor |
| 24 | Den ausgelieferten Stand messen | S | 02, 07, 08 |
| 25 | Abschluss-Review | M | alle |

**Blöcke:** A Grundlage (01 bis 03) · B Start und Terminal (04 bis 09) · C Oberfläche (10 bis 17) · D Sicherheit und Robustheit (18, 19) · E Ordnung und Abschluss (20 bis 25).

## 5. Entscheidungen

Vorschläge dieses Plans. Der Nutzer kann jede kippen.

| Nr. | Frage | Vorschlag |
|---|---|---|
| F-1 | `node-pty`-Beta behalten? | Ja, wie ADR 0006. Ticket 01 stellt sie erst her, Ticket 02 fängt ihre Folgen ab. Zeigt Ticket 01, dass 1.1.0 mit einem Helfer stabil läuft (der Live-Test dieses Reviews lief so, zwei Sessions, kein Absturz), steht das im Ticket und die Frage geht an den Nutzer |
| F-2 | Sperre gegen eine zweite Instanz? | Ja. Der zweite Start holt das vorhandene Fenster nach vorn |
| F-3 | Letztes Fenster schließen: fragen, wenn Sessions offen sind? | Nein. Sessions laufen im Hintergrund weiter, das ist der Sinn. Gefragt wird nur bei Status *läuft*, wie heute. Der Text sagt es klarer (Ticket 03) |
| F-4 | Bündeln und Bremse bauen? | Bündeln ja (klein, im Helfer). Bremse nach Messung in Ticket 08 |
| F-5 | Fenster des letzten Laufs wieder öffnen? | Nein, Startseite bleibt. Größe und Lage je Umgebung merken (Ticket 15) |
| F-6 | Meldung, wenn eine Session dich braucht? | Taskleiste blinkt, Zahl im Fenstertitel. Keine System-Benachrichtigung ohne Einstellung dafür |
| F-7 | Leiste „Raster“ mit der Kopfzeile der Session zusammenlegen? | Ja, wenn die Maße aus dem E2E-Fall „ein Rahmen“ dabei stehen bleiben. Sonst nur die leere Subagent-Zeile ausblenden |

## 6. Was am Ende wahr sein muss

- `npm ls node-pty` zeigt die festgelegte Version, `npm run check:full` ist grün, dreimal hintereinander E2E grün.
- Kaltstart einer Session: bis zum fertigen Bild nur Schritte, kein Zwischentext von `claude`.
- Keine Kachel ohne Inhalt: Schritt, Bild oder Fehler mit Weg weiter.
- Kein „–“ als Name, Status oder Zeile.
- Kein Text mit „Error invoking remote method“ in der Oberfläche.
- Jede Hauptaktion geht mit der Tastatur.
- App beenden hinterlässt keinen Prozess. Zweiter Start öffnet keine zweite Instanz.
- Tickets, Plan und Doku beschreiben den Stand, der da ist.
- [abschluss.md](feinschliff-abschluss.md) sagt, was fertig ist, was nicht und was ein Mensch noch prüfen muss.
