# 02: Clickdummy des Prüfflusses

**What to build:** Ein Clickdummy zeigt den ganzen Prüffluss in der echten App-Gestaltung: Prüfliste → eigene Prüfseite → Diff einer Datei mit Prüfnotiz → Abnehmen oder Zurückgeben; seine Abnahme durch den Nutzer gibt den Bau frei, ein Test mit fünf Personen läuft daneben.

Plan: [Entscheidungen Q1–Q71](../spec.md) und [Referenz](../prototype/prueffluss/README.md).

**Type:** prototype

**Blocked by:** 01

**Status:** resolved

## Abnahmekriterien

- [ ] Der Clickdummy liegt unter `.scratch/verified-delivery/prototype/prueffluss/` und deckt die vier Stationen ab, je mit leerem, normalem und fehlerhaftem Zustand („Basis unbekannt“, „ohne Beleg“, „veraltet“).
- [ ] „Zur Prüfung“ erscheint als Chip an Kachel und Kopf der Session, der Session-Status bleibt bei vier Wörtern (Q5); der Diff steht in der App (Q2).
- [ ] Er zeigt das Urteil einer Review-Session auf der Prüfseite (Q14) und im Rückgabedialog „Danach Session starten“ mit der Vorlage „Nacharbeit“ ohne Folgedialog (Q16, Q22).
- [ ] Der Nutzer hat den Clickdummy abgenommen; seine Änderungen sind in die Tickets der drei Bereiche eingearbeitet. Das gibt den Bau frei (Q20).
- [ ] Der Test mit fünf Personen ist vorbereitet: Aufgaben, eine absichtlich eingebaute fehlerhafte Änderung und die Regel „mindestens 4 von 5 entscheiden, ohne die App zu verlassen, und finden sie“ (Q8). Er blockiert den Bau nicht; seine Ergebnisse kommen, sobald er lief, unter `## Comments` und als Korrektur in die Tickets.
- [ ] Der Clickdummy zeigt vorausgewählte Notizentwürfe bei der Rückgabe und die einklappbare Dateiliste mit sichtbarer Navigation auf schmalen Flächen (Q24, Q25).
- [ ] Der Auftrag bleibt offen über den Kriterien, der Beleg steht unter dem Kriterium, der Stand links (Q26). Der Reiter „Runbook“ zeigt den Weg bis zur Auslieferung (Q27).
- [ ] Der Entwurf zeigt Dateisuche, ausgerichtete Zähler, Ticketnotizen, den gemeinsamen Chat rechts und die Rückgabe mit Chat-Verweis (Q28–Q32).
- [ ] Die Demo zeigt den Vergleich mit dem ursprünglichen Auftrag, geplante und tatsächliche Nachweise, die Herkunft der Belege und die aufklappbaren Erfolge (Q33–Q36).
- [ ] Ein UI-Beispiel zeigt den abgenommenen Entwurf und die Umsetzung im gleichen Zustand bei gleicher Fenstergröße sowie den Weg zum Prüftab (Q37).
- [ ] Die Demo lässt „Gemeldet“ und „Klärungsbedarf“ sichtbar und fasst nur „Nachgewiesen“ zusammen. Sie zeigt die Herkunft der Gegenprüfung und den Einstieg zur Wiederholung am Kriterium (Q38, Q39, Q41).
- [ ] Die Demo zeigt eine Rückgabe und die anschließende Wiederprüfung mit neuer Agentenantwort, einer gemeldeten Korrektur, einer weiterhin offenen Notiz, unterschiedlich betroffenen Belegen und einer Änderung ohne Zuordnung (Q43–Q47).
- [ ] Die Demo zeigt Hintergrundprüfungen, die datenbasierte Übersicht, drei Vergleichsansichten und den interaktiven Prüftab, die offene Rückfrage vor beiden Entscheidungen sowie die schnelle Abnahme mit Rückgängig (Q48–Q52).
- [ ] Je Zustand führt eine hervorgehobene Aktion zur nächsten Entscheidung. Die Wiederprüfung zeigt die konkreten Korrekturen und ihre Nachweise. Erfolgreiche Kontrollen und optionale Vorschläge sind aufklappbar (Q53, Q54).
- [ ] Die Demo lässt sich als Einzelprüfung und als gefilterte Serie durchspielen. Pause und Fortsetzen, Wechsel zur Detailansicht, Notiz am Befund und die Einzelentscheidung je Ticket sind erreichbar (Q55–Q57).
- [ ] Die geführte Prüfung zeigt das Änderungsvolumen und den direkten Weg zum Diff. Der letzte Pfeil führt nicht zur Entscheidung. Der Rückweg bleibt auf der Entscheidung sichtbar (Q58, Q59).
- [ ] Manuelle Bestätigungen zählen in Prüfung und Entscheidung für denselben Stand. Navigation bestätigt nichts (Q60).
- [ ] Belege und Anhänge lassen sich je Prüfpunkt hinzufügen und entfernen. Ein Bugreport erzeugt ein eigenes verknüpftes Ticket im Backlog (Q61, Q62).

## Comments

Die Runden sind ein historisches Protokoll. Die Abnahme ist abgeschlossen, der Nutzertest läuft als 25 separat.

- 2026-12-15 · Der Nutzer hat den Clickdummy nach Runde 23 in PR #68 ausdrücklich abgenommen. Der Stand `1107a36f1` ist für die Umsetzung freigegeben (Q20). Der Test mit fünf Personen bleibt eine separate Aufgabe.
- 2026-12-15, Runde 23: [Akzeptierte Datei](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03&diff=0&files) bleibt geöffnet. Der nächste Schritt ist eine eigene Aktion (Q70).
- 2026-12-15, Runde 22: [Dateifolge](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03&diff=1), Einstieg in die Führung und [Wechsel zwischen Prüfnotizen und Runbook](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03&runbook) in Edge geprüft (Q70, Q71).
- 2026-12-15, Runde 21: [Ticketentscheidung](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03) und [Dateiprüfung](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03&diff=1) getrennt prüfen (Q68, Q69).
- 2026-12-15, Runde 20: [Erfüllt bei #16](../prototype/prueffluss/clickdummy.html#ticket=worktree-management/16&guide=1) und [Nacharbeitsauftrag bei #03](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&handoff&dialog=return). Auswahl, Rücknahme, Entwurf, Chatwechsel und Rückgabekommentar geprüft (Q66, Q67).
- 2026-12-15, Runde 19: [Standvergleich und Abschluss bei #03](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03) sowie die Dateisichtung bei #16 in Edge prüfen (Q63–Q65).
- 2026-12-15, Runde 18: [Neun manuelle Kriterien](../prototype/prueffluss/clickdummy.html#ticket=worktree-management/16&guide=1). Belege, Beanstandung und separates Bug-Ticket ausprobieren.
- 2026-12-15, Runde 17: [Pause im Diff](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&guide=2&diff=0). „Pausieren“ hält die Ansicht offen. „Fortsetzen“ gibt sie wieder frei (Q56).
- 2026-12-15, Runde 16: [Diff im Prüfpunkt](../prototype/prueffluss/clickdummy.html#ticket=verified-delivery/03&guide=2&diff=0). Statusfeld und Dateilinks öffnen die Änderungen innerhalb der geführten Prüfung.
- 2026-12-15, Runde 15: [Ein Prüfpunkt](../prototype/prueffluss/clickdummy.html#ticket=sessions/54&guide=1), [letzter Punkt mit Diff](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&guide=5). Navigation, Rücksprung zum Punkt und Wechsel in den Diff in Edge durchgeklickt.
- 2026-12-15, Runde 14: [Einzelprüfung](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&guide=1), [Serie](../prototype/prueffluss/clickdummy.html#series) und Notizen an Belegen, Vergleichsausschnitten und Runbook-Schritten erproben. Die Nutzerabnahme erfolgte nach Runde 23.
- 2026-12-15, Runde 13: [Erstprüfung](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03) und [Wiederprüfung](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&again) nach Q53/Q54 überarbeitet. Bei 1366 × 768 braucht der Weg vom fokussierten Reiter „Abnahme“ zu „Vergleichen“ in der Erstprüfung 7 statt 25 Tab-Schritte. Der Test ist in 25 eingeplant.
- 2026-12-15, Runde 12: [Nutzerforschung](../research/nutzerabnahme/bericht.md) mit 27 öffentlichen Beiträgen und neun Studien. Im [Clickdummy](../prototype/prueffluss/README.md) Schutzbedingungen, Teständerungen, persönlichen Prüfstand, fachliche Gruppierung und den Abschluss der Nacharbeit erproben. Die Nutzererprobung ist in 25 eingeplant.
- 2026-12-15, Q33–Q52: [Erstprüfung](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03), [Wiederprüfung](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&again) und [schnelle Abnahme](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&ready) sind im Clickdummy verbunden. Die Abnahme erfolgte nach Runde 23.
- 2026-12-14, Runde 7: Unabhängige Bewertung von `6ec2d880c` mit 34/40 für den Prüffluss und separat 29/40 für das Runbook. Anschließend [Suche](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&diff=0&files&path=DiffView), Ticketnotizen und [Chat](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&notes&chat) ergänzt.
- 2026-12-14, Runde 6: Unabhängige Folgereview des bisherigen Standes mit 26/40 gegenüber 23/40. Anschließend die Abnahme überarbeitet und das [Runbook](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03&runbook) ergänzt.
- 2026-12-14, Runde 5: Review und Feinschliff. Entwürfe im Rückgabedialog und eingeklappte Dateiliste auf schmalen Flächen (Q24, Q25).
- 2026-12-14, Runde 4: Direkter Einstieg aus „Zu prüfen“ in die [Prüfseite](../prototype/prueffluss/clickdummy.html#ticket=aenderungen-pruefen/03) (Q23). Die drei Reiter sind ein Entwurf.
- 2026-12-14, Runde 3: Session-Start direkt im Rückgabedialog wie beim Anlegen eines Tickets (Q22).
- 2026-12-14, Runde 2: [Abnahme und Rückgabe](../prototype/prueffluss/README.md) durchgeklickt. Diff mit der Git-Leiste abgeglichen (Q21). Die Abnahme erfolgte nach Runde 23.
- 2026-12-14, Runde 1: [Clickdummy](../prototype/prueffluss/clickdummy.html), Anleitung und Fragen an die Runde im [README](../prototype/prueffluss/README.md). Befund nebenbei: In diesem Repo stehen 290 offene Tickets in „Verify“, alle ohne Belege.

## Answer

Am 15.12.2026 vom Nutzer abgenommen. Die Referenz ist [Runde 23](../prototype/prueffluss/README.md) mit Commit `1107a36f1`. Frühere Hinweise auf eine ausstehende Abnahme sind historisch. Die [Übergabe](../specs/uebergabe.md) verteilt die Umsetzung auf alle drei Bereiche. Die Erprobung mit fünf Personen bleibt [25](25-nutzertest.md) vorbehalten.
