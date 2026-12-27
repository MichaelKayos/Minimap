# Welle 3 · Manuell entfernen

15.12.2026 · Aufbauend auf dem Stand `320bd0a02` der Welle 2. Die Tickets 14–16 bleiben zur Abnahme offen. Welle 4 und M15–M17 wurden nicht begonnen.

## Verhalten und Gegenproben

| Weg | Nachweis | Grenze |
| --- | --- | --- |
| [17 · Verwerfen](../issues/17-verwerfen.md) | Einzelne neue Dateien und gemischte Auswahl über denselben Dialog. Die Vorschau bindet Status, Checkout, Dateistand und Pfad. Die echte Rückholung verwendet eine Kopie ohne Überschreiben. Der Test tauscht die Datei vor der Bestätigung gegen einen Ordner mit Inhalt, eine Verknüpfung und eine andere Datei aus. | Gesicherte Dateien bleiben unter dem angezeigten Ordner im Git-Verzeichnis. Die Rückholung ist manuell. Bei einer gescheiterten Wiederherstellung aus dem Index zeigt die Liste auch die offenen Pfade. |
| [18 · Stashes](../issues/18-stash-entfernen.md) | Im echten Repository bleiben bei Konflikt oder geänderter Liste die Stashes erhalten. Eine doppelte Objekt-ID an anderer Position genügt der Prüfung nicht. Bei erfolgreichem Pop verschwindet nur der bestätigte Eintrag. Der Store testet das bestätigte Rückkehrangebot nach Branchwechsel. | Zwischen letzter Prüfung und nativem Drop kann ein fremder Schreiber die Liste verändern. Akzeptiertes Restrisiko D28 ausschließlich für manuelle Aufträge. |
| [19 · Remote-Branch](../issues/19-remote-branch.md) | Ein echter Bare-Remote prüft Abbruch, geänderte Standardzuordnung, neue Spitze und anderen Push-Endpunkt. Ein Pre-Receive-Hook versucht während der Übertragung, den zu löschenden Branch zum Standardbranch zu machen. Git verweigert den Wechsel. Nach der Übertragung ist HEAD wieder frei. | Bei nicht nachweisbarem Schutz ist nur das Löschen dort gesperrt. Gehostete Remotes bleiben eine Abweichung vom vollständigen Produktziel. Die lokale Sperre setzt normales Git-Verhalten voraus. |

Die Befehle und die weiteren technischen Grenzen stehen in [ADR 0026](../../../docs/adr/0026-manuell-entfernen.md). Die Integrationstests in `tests/unit/main/app/git-panel-removal.test.ts` teilen sich die Testumgebung mit den Tests für Commit und Push. Die Git-Prozesse verwenden ein eigenes Verzeichnis ohne globale Benutzerkonfiguration und nur Dateitransport. Für Teilerfolg und die Änderung zwischen Anwendung und Entfernung wird die jeweilige Port-Operation gezielt ersetzt.

## Prüfung unter Windows

- Drei Durchgänge mit eigener Electron-Instanz, leerem Profil und lokalem Testprojekt. Im ersten Durchgang zeigten die Rückfragen für Drop und Remote-Löschung den Fokus auf Abbrechen. Nach gemischtem Verwerfen enthielt die Sicherung den ursprünglichen Inhalt. Drop entfernte den gewählten Eintrag, Pop stellte die Änderung wieder her. Nach dem Löschen zeigte Git den erhaltenen lokalen Branch mit fehlendem Upstream.
- Die erste Prüfung zeigte einen veralteten Remote-Hinweis im Verlauf und verlorenen Fokus nach der letzten Stash-Entfernung. Im zweiten Durchgang verschwanden die Remote-Markierungen in Liste und Verlauf. Der lokale Branch blieb angezeigt. Der Tastaturfokus stand auf dem leeren Zustand der Stash-Liste.
- `npm run test:web -- --workers=2` bestand in Chromium und WebKit mit 168 von 168 Fällen.
- `npm run test:e2e` bestand mit 231 Fällen der Ersatzplattform, 32 Fällen der realen Plattform und beiden Sprachläufen. Der Linux-Test für zwanzig PTYs entfiel unter Windows.
- Der erste Gesamtlauf scheiterte an einem Timeout außerhalb der Git-Leiste. Der fokussierte Nachlauf bestand alle 25 Fälle einschließlich der betreffenden Shell-Prüfung. Die Fehlermeldungen der Vorläufe stehen in den Tickets.

- Der zweite Gesamtlauf erreichte beim Einlesen des Trackers die Zeitgrenze. Im dritten Lauf fehlte die Startantwort eines Vitest-Workers. Alle drei Fälle der betroffenen Datei bestanden separat. Die gemessene Komplexität von `discardFiles` erforderte die Aufteilung in getrennte Schleifen für Sicherung und Wiederherstellung.
- Der vierte Lauf von `npm run check` mit drei Workern bestand mit 13.401 bestandenen und 40 ausgelassenen Tests. Format, Typprüfung, Lint, Build, Einstiegsbudget und Qualität bestanden. `npm run quality:change -- --base 320bd0a02` fand in den 52 geänderten Dateien keine neuen Befunde. Drei CSS-Hinweise stammen aus dem Ausgangsstand.
- Die Browser- und Electron-Suiten liefen vor der abschließenden Aufteilung der Schleifen. Beim dritten Live-Durchgang auf dem endgültigen Stand wurde eine einzelne neue Datei per Hover-Aktion verworfen, ohne Überschreiben aus der Sicherung zurückkopiert und anschließend in einer gemischten Auswahl erneut verworfen. Beide Sicherungen enthielten den ursprünglichen Inhalt. Die verfolgte Datei entsprach danach dem Index und Git meldete eine saubere Arbeitskopie.
- Alle Läufe waren lokal unter Windows. Keine Aussage über macOS, Linux, gehostete Remotes oder eine plattformübergreifende CI. Die unabhängige Gesamtabnahme gehört zu Welle 4.
