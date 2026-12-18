# Informationsarchitektur: Worktree-Ansicht und Reiter „Worktrees“

Stand 2026-12-14, abgeleitet aus dem [Dossier](dossier.md) (ITER-01, Empfehlung `reshape`, Konfidenz niedrig). Das ist eine Vorlage für den Clickdummy, keine Entscheidung. Die offenen Entscheidungen stehen am Ende.

## Zweck

Die Ansicht beantwortet in dieser Reihenfolge:

1. **Wo steht der Worktree?** Zustand in Faktenwörtern.
2. **Was ist als Nächstes zu tun, oder was hält es auf?** Ein Schritt oder sein Sperrgrund als Wort.
3. **Was ist seit der Abzweigung passiert?** Commits, geänderte Dateien, offene Änderungen. Gemeint ist „Stand beurteilen“, nicht Diffs lesen (F-086).

Sessions überwachen bleibt möglich, ist aber nicht der Hauptzweck. Ausnahme: „braucht dich“ steht immer vor dem Schritt (F-049).

## Objekte

| Objekt | Trägt | Ort |
|---|---|---|
| **Worktree** | Name, Zustand, Besitzer, `Branch ← Basis`, Schritt | Zeile im Reiter (Index), Ansicht (Detail) |
| **Hauptordner** | ausgecheckter Branch, ob er Basis ist, offene Änderungen, Sessions dort | eigene erste Zeile im Reiter, eigene Ansicht |
| **Session** | Status als Wort, Titel | im Worktree oder Hauptordner |

Der Hauptordner ist kein Worktree mit Lücken (F-010, F-021). Er hat keinen Lebenszyklus-Schritt, keinen Worktree-Zustand und keine eigene Liste der Worktrees; die stünde doppelt zum Reiter (F-089).

## Ansicht eines Worktrees, von oben nach unten

1. **Rückweg** (`nav`) und **Name**
2. **Zustand und Schritt**
   - Zeile in Faktenwörtern: `3 Commits voraus · Ticket erledigt · 2 Commits zurück` · Besitzer · `Branch ← Basis`. Nie „bereit“: Es gibt keine Prüfung auf Konflikte oder CI, und der Zustand ist an der lokalen Basis gemessen (F-073, F-074).
   - Genau **ein** hervorgehobener Schritt oder sein Sperrgrund, etwa `Aufräumen · 1 Session läuft`.
   - **Werkzeuge** eine Ebene tiefer und leise: Explorer, Terminal, Pfad kopieren. Es sind dieselben Einträge wie im Menü ⋯ des Reiters.
3. **Sessions, die dich brauchen**, nur wenn es welche gibt
4. **Was passiert ist:** Commits · Geänderte Dateien · Offene Änderungen, je mit Zahl
5. **Weitere Sessions:** das Raster bleibt hier, unten (Variante A). Terminals bleiben gemountet (F-056, F-064).
6. **n beendet**

## Schritt je Zustand (Vorschlag)

| Zustand | Hervorgehobener Schritt |
|---|---|
| nicht vorbereitet | Vorbereiten |
| n Commits voraus · Ticket erledigt | Zusammenführen … |
| n Commits voraus · Ticket offen, oder sauber | keiner; „Zusammenführen …“ und „Worktree entfernen …“ eine Ebene tiefer |
| zusammengeführt (Basis im Hauptordner ausgecheckt), zusammengeführt (Squash) | Aufräumen |
| zusammengeführt in einen anderen Branch | Worktree entfernen … |
| fehlt | Eintrag entfernen … |
| offene Änderungen; fehlt · fremd gesperrt | keiner |

Gesperrt heißt sichtbar und fokussierbar, mit Grund als Wort. Rückfragen vor zerstörenden Aktionen und „Minimap merged nie selbst“ bleiben, wie sie sind (A-08).

## Ansicht des Hauptordners

Name „Hauptordner“ · Branch, darunter `Basis von n Worktrees` als Wort, falls zutreffend. Dann die Sessions, die dich brauchen, die offenen Änderungen, das Raster seiner Sessions und „n beendet“. Es gibt keinen Schritt und keine Commit- oder Dateiliste.

## Reiter „Worktrees“ (Index)

- Erste Zeile ist der Hauptordner, schmal.
- Je Worktree stehen dieselben Felder in derselben Reihenfolge wie im Block „Zustand und Schritt“, kürzer: Name, Zustand · Besitzer, `Branch ← Basis`, Schritt als Wort. Nur Felder aus der Worktree-Liste, keine Commit- oder Dateizahlen (F-062).
- Bis zu zwei Sessions, „braucht dich“ zuerst, dann „+n“.
- Der Schritt steht auch im Menü ⋯ und im zugänglichen Namen der Zeile.
- „Zusammengeführt (n)“ bleibt unten.

## Korrekturen, unabhängig vom Redesign

- „offene Änderungen“ verdeckt „n Commits voraus“ nicht mehr (F-029).
- Ein Wort für den Abstand zur Basis, statt „Basis n neuer“ im Reiter und „n Commits zurück“ in der Ansicht.
- Gesperrte Knöpfe nennen ihren Grund als Wort. Rolle der Listeneinträge im Reiter, Rückweg als `nav`, wechselnder Schritt über eine höfliche Live-Region.

## Nicht im Umfang

Konfliktvorschau, PR- und CI-Status, Remote-Vergleich und `fetch`, Knöpfe, die `git` ausführen statt eine Session zu starten, Merge in der App. Das bleibt bei [Verified Delivery](../../../verified-delivery/spec.md) beziehungsweise außerhalb von Minimap (ADR 0016).

## Entschieden für den Clickdummy (PO, 2026-12-14)

- Der Lebenszyklus-Schritt ist der eine Primärknopf, „Neue Session“ wird sekundär. Ohne Schritt ist nichts hervorgehoben.
- Der Clickdummy zeigt beide Varianten mit Umschalter: A mit Raster unten, B mit kompakten Session-Zeilen.
- Bei „n Commits voraus · Ticket offen“ ist kein Schritt hervorgehoben.
- „Ticket in Prüfung“ erscheint als eigenes Faktenwort, mit „Zusammenführen …“ als Schritt.

## Runde 2 (PO, 2026-12-14)

Die Session-Karten stehen oben, direkt unter „Zustand und Schritt“; Variante B entfällt (Q47). Die Abschnitte lassen sich zuklappen (Q48). Ein Klick auf eine Datei öffnet ihren Diff (Q49). Damit gilt der Diff je Datei nicht mehr als „nicht im Umfang“, braucht aber eine Ergänzung von ADR 0016.

## Runde 3 (PO, 2026-12-14)

- Q53: Klick auf eine Datei öffnet sie; ± am Ende des Namens öffnet den Diff.
- Q54: Suchfeld „Dateien filtern“ über beiden Dateilisten, Zahl „n von m“.
- Q55: Commits klappen auf zu Nachricht (ohne Betreff) und Dateien; ± zeigt den Diff im Commit. ADR 0016 ist dafür ergänzt.
- Q56: Gelöschte Dateien stehen durchgestrichen, das Wort „gelöscht“ bleibt.

## Für den Clickdummy zu entscheiden (vor dem 2026-12-14)

1. **Schritt-Tabelle** (A-17): Stimmt die Zuordnung, besonders „n Commits voraus · Ticket offen“ ohne hervorgehobenen Schritt?
2. **Ein primärer Knopf je Ansicht** (F-035): Heute ist das „Neue Session“. Wird es der Lebenszyklus-Schritt, und „Neue Session“ wird sekundär?
3. **Variante A oder B** (EXP-01): A behält das Raster unten. B zeigt die Sessions als kompakte Zeilen und braucht vorher einen Spike zu den Terminal-Slots (EXP-04).
4. **Prüfspalte** (STORY-08): „Ticket in Prüfung“ als eigenes Faktenwort, jetzt oder später?
