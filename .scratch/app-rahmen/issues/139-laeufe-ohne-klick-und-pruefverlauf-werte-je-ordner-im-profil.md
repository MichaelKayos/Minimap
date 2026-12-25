# 139: Läufe ohne Klick und Prüfverlauf: Werte je Ordner im Profil

**What to build:** Die Konfiguration des Autopiloten, der Autopilot für Pull Requests, der Schalter der unabhängigen Prüfung und der Hintergrund der Inbox werden Definitionen je Ordner, die Rechte tragen und im Profil bleiben. „Verlauf der Prüfung aus“ wird eine lokale Definition ohne Rechte.

**Type:** task

**Blocked by:** 120, 119

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 118, 125, 132, 133, 135

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (5 von 67): `autopilot.json · config`, `independent-reviews.json · Schalter`, `inbox-background.json`, `extension-data/pull-requests/settings.json`, `review-history-off.json`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). Nach E125 entfällt der Eintrag `inbox.background` des Fenstervertrags zugunsten dieser Einstellung. Pull Request #333 bringt weitere Einstellungen des Autopiloten (Abstand der Abfragen, Zahl der Ansprüche, Tagesgrenze); sie werden Definitionen in diesem Ticket.

**Wartet auf:** Pull Request #333 in `main` (E143)

## Abnahmekriterien

- [ ] Die vier Werte, die Läufe ohne Klick starten, haben Geltung `folder` mit „lokal“ und tragen Rechte (E132). Der Eintrag `inbox.background` des Fenstervertrags entfällt (E125): Das Fenster liest und schreibt den Wert über die Einstellung.
  - Prüfung: critical · Regeltest aus 119; Test: Eine Datei im Projekt bleibt ohne Wirkung · manual
- [ ] Unlesbar gilt: Autopilot aus und Rechteprofil `read-only`, unabhängige Prüfung aus, Hintergrund der Inbox aus, Autopilot für Pull Requests im Modus `manual`. Die Vorgaben für neue Profile bleiben (E133).
  - Prüfung: critical · Test je Wert mit beschädigter Datei · manual
- [ ] „Verlauf der Prüfung aus“ hat Geltung `folder` mit „lokal“ und kein Merkmal; unlesbar gilt „aus“ wie heute.
  - Prüfung: standard · Test mit beschädigter Datei · manual
- [ ] Die Konfiguration des Autopiloten und den Modus für Pull Requests schreibt nur der Mensch (E118).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Laufzeitdaten in denselben Dateien (Stand der Läufe, Vermerke der Prüfung) bleiben, wo sie sind.
  - Prüfung: standard · Test: Stand vor und nach dem Umzug gleich · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments
