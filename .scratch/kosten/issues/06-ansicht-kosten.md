# 06: Übersicht „Kosten“

**What to build:** Eine eigene Seite je Ordner zeigt Tokens und geschätzte Kosten für den Ordner mit Aufschlüsselung nach Feature, Ticket, Session, Modell und Tag, mit Export als CSV. Kosten erscheinen sonst nirgends in der App.

**Type:** task

**Blocked by:** 03, 04, 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ein Knopf „Kosten“ öffnet die Seite: im Kopf des Session-Rasters neben „Features“, „Beendet“ und „Archiv“, und im Kopf der Feature-Liste neben „Workflow konfigurieren“. Sonst zeigt die App keine Beträge: Kacheln, Session-Baum, Seitenleiste, Board, Feature-Überschriften und Ticket-Details bleiben unverändert.
- [ ] Die Seite folgt dem Muster der App: Zurück-Link, Überschrift „Kosten“, Metazeile (Basisordner, Zeitraum, „Sessions dieses Rechners“), rechts Zeitraum (7 Tage, 30 Tage, Alles), „Preise konfigurieren“ (ruhiger Knopf wie „Workflow konfigurieren“, öffnet den Dialog aus Ticket 08) und „CSV exportieren“.
- [ ] Eine Summenzeile zeigt Betrag, Tokens und Zahl der Sessions. Darunter steht sichtbar (nicht im Tooltip), worauf der Betrag beruht: API-Preise oder eigene Preise mit Stand, dass ein Abo diesen Betrag nicht kostet, gemeldete Beträge und eine laufende Session.
- [ ] Ein unbekannter Preis erscheint nie als 0,00 $, sondern als „Preis unbekannt“ oder „+ unbekannt“. Die Summenzeile nennt Tokens und Modell ohne Preis und verlinkt „Preis eintragen“.
- [ ] Aufbau nach Variante A des Klick-Dummys: Verlauf je Tag, Features als Zeilen wie in der Feature-Liste mit Betrag, Tokens und „% des Ordners“, „Ohne Ticket“ abgesetzt darunter, dann die fünf teuersten Sessions als Tabelle. Ein Klick führt zu den Seiten aus Ticket 07.
- [ ] Ein Zeitraum ohne Tokens zeigt „Keine Tokens in den letzten 7 Tagen“, den letzten aktiven Tag und „Alles anzeigen“.
- [ ] Der Verlauf je Tag ist mit der Tastatur bedienbar (Pfeiltasten, Pos1, Ende, Esc) und sagt Tag, Betrag und Tokens an.
- [ ] Beträge nutzen keine Statusfarben. Balken und Verlauf sind neutral (DESIGN.md, „The Colour Is State Rule“).
- [ ] Export als CSV über den Speichern-Dialog des Systems, mit einer Zeile je Session, Modell und Tag, samt Ticket und Feature.
- [ ] Mit der Tastatur bedienbar, Deutsch und Englisch, Komponententests mit der Fake-API, ein E2E-Fall mit einem Fixture-Transkript.

## Comments

- 2026-12-08: Nach dem Klick-Dummy geändert. Kosten erscheinen nur in eigenen Ansichten, nicht im Board, nicht an Kacheln und nicht in der Seitenleiste.
- 2026-12-08: Variante A gewählt, B verworfen. Kriterien nach Critique und Polish des Dummys nachgeführt (sichtbare Einordnung, unbekannte Preise, leerer Zeitraum, Tastatur im Verlauf, teuerste Sessions).
