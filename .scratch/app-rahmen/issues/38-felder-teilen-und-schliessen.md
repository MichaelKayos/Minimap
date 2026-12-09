---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 38: Felder teilen und schließen

**What to build:** Der Hauptbereich lässt sich beliebig oft neben- und untereinander teilen: über vier Randzonen an jedem Feld, das Kontextmenü und zwei Kürzel. ✕ gibt den Platz an den Nachbarn. Jedes Feld ist mindestens 240 × 160 px groß.

**Type:** task

**Blocked by:** 37

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Modell“, „Teilen“, „Schließen und Verschieben“ (nur Schließen) und „Teiler“. Entscheidungen 1, 2, 5, 14 und 20 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Rekursive Darstellung:** Teilungen und Felder, beliebig verschachtelt.
   - Eine Feld-Komponente ersetzt `TerminalHalf.vue` und `SecondHalf.vue`.
   - Jedes Feld hat eine eigene Kopfzeile, eine Zeile von 32 px (Plan, „Kopfzeile eines Feldes“):
     - bei einer Session Titel und Status als Wort, bei einer Datei Name und Pfad;
     - rechts die Knöpfe Raster-Popup, Vergrößern (sobald 42 da ist), ⋯ und ✕;
     - Model, Subagents, Umbenennen und Beenden stehen im ⋯-Menü statt in der großen Kopfzeile von heute (`SessionHeader.vue`).
   - Vorlage für Aussehen und Verhalten ist der Clickdummy [`prototype/felder/`](../prototype/felder/README.md).
2. **Randzonen:** Beim Ziehen einer Datei aus dem Explorer oder einer Session aus dem Raster-Popup zeigt jedes Feld vier Randzonen, auch wenn schon geteilt ist.
   - Über einer Zone teilt sich das Feld als Vorschau.
   - Loslassen öffnet den Inhalt im neuen Feld; Abbruch oder Verlassen stellt den Stand vorher her.
   - Mitte eines Terminals: `@pfad` wie heute. Ordner: keine Zonen.
3. **Äußerer Rand:**
   - Am linken und rechten Rand des ganzen Hauptbereichs liegt je ein Streifen von etwa 28 px, der den Randzonen der Felder vorgeht.
   - Loslassen dort öffnet den Inhalt als neue Spalte über die ganze Höhe. Bei bestehenden Spalten bekommt sie einen gleichen Anteil, sonst die Hälfte.
   - Ohne Platz für die Mindestgröße entsteht keine Spalte.
4. **Raster-Popup** (`SplitSessionButton.vue`, sessions/24): Der Knopf steht in der Kopfzeile jedes Feldes mit Inhalt und ist nur ausgegraut, wenn das Feld keinen Platz zum Teilen hat (Grund per `aria-describedby` wie heute). Sessions, die schon in einem Feld stehen, bleiben im Popup ausgegraut. Ziehen einer Kachel daraus nutzt die Randzonen aller Felder.
5. **Kontextmenü** im Explorer: „Rechts daneben öffnen“ und „Darunter öffnen“ statt „Daneben öffnen“. Die Datei öffnet sich neben dem aktiven Feld.
6. **Kürzel** im Menü „Gehe zu“: Cmd/Ctrl+Shift+D teilt das aktive Feld nach rechts, Cmd/Ctrl+Shift+U nach unten. Das neue Feld ist leer und wird aktiv.
7. **Leeres Feld:**
   - Es zeigt „Session wählen“ (die Auswahl wie heute beim Teilen), „Neue Session“ (Schnellstart in diesem Feld) und „Datei wählen“ (die Dateisuche, Ziel dieses Feld).
   - Bricht man ab, bleibt es leer.
8. **Mindestgröße** 240 × 160 px.
   - Ohne Platz erscheint in dieser Richtung keine Randzone.
   - Menüpunkt und Kürzel sind dann ausgegraut beziehungsweise tun nichts, mit einer ruhigen Ansage („Kein Platz zum Teilen“).
9. **Teiler** zwischen allen Kindern einer Teilung, waagerecht und senkrecht.
   - Bedienung wie heute: Ziehen, Pfeiltasten ±3 %, Pos1 und Ende.
   - Grenze ist die Mindestgröße beider Nachbarn.
   - Die Größe der PTY wird gedrosselt.
10. **Schließen:**
   - ✕ gibt den Platz an den Nachbarn im selben Strang; beim letzten Feld bleibt das Vollbild.
   - Bei ungespeicherten Änderungen kommt die Rückfrage wie heute.
   - Eine Session bleibt angehängt.
11. **Spezifikation:** In der Spezifikation Session-App bekommen Abschnitte 5.4, 8.2 und 8.4 einen Hinweis „Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md)“, und „Hälfte“ wird dort zu „Feld“.

## Abnahmekriterien

- [ ] Randzonen oben, unten, links und rechts an jedem Feld, auch wenn schon geteilt ist; Loslassen teilt dieses Feld in der Richtung, Abbruch stellt den Stand vorher her
- [ ] Ziehen an den äußeren linken oder rechten Rand des Hauptbereichs öffnet den Inhalt als Spalte über die ganze Höhe, auch wenn darunter ein Feld mit eigener Randzone liegt; bei bestehenden Spalten mit gleichem Anteil; ohne Platz entsteht keine (Unit-Test im Modell, E2E)
- [ ] Ziehen aus dem Explorer und aus dem Raster-Popup nutzt dieselben Zonen; Mitte eines Terminals fügt weiter `@pfad` ein; Ordner zeigen keine Zonen
- [ ] Der Knopf für das Raster-Popup steht in jeder Kopfzeile und ist nur ohne Platz ausgegraut; Sessions in einem Feld sind im Popup ausgegraut
- [ ] Kontextmenü „Rechts daneben öffnen“ und „Darunter öffnen“ öffnet die Datei im neuen Feld neben dem aktiven
- [ ] Cmd/Ctrl+Shift+D und Cmd/Ctrl+Shift+U teilen das aktive Feld in ein leeres, aktives Feld mit „Session wählen“, „Neue Session“ und „Datei wählen“
- [ ] Kein Feld wird kleiner als 240 × 160 px: weder durch Teilen noch durch einen Teiler noch durch Verkleinern des Fensters (dann schrumpfen die Felder bis zur Grenze und der Hauptbereich scrollt nicht, sondern schneidet ab); ohne Platz keine Zone, Menüpunkt ausgegraut
- [ ] ✕ gibt den Platz an den Nachbarn im selben Strang; verschachtelte Teilungen lösen sich richtig auf (Unit-Test im Modell, E2E mit drei Feldern)
- [ ] Jedes Feld hat eine Kopfzeile von 32 px mit Status als Wort oder Name und Pfad; Model, Subagents, Umbenennen und Beenden stehen im ⋯-Menü; das Statuswort wird nie gekürzt
- [ ] Terminals passen ihre Größe beim Teilen, Schließen und Ziehen eines Teilers an, gedrosselt wie in 05
- [ ] Von Hand: acht Terminal-Felder gleichzeitig laufen ohne verlorene WebGL-Darstellung (oder fallen sauber auf den DOM-Renderer zurück); Ergebnis unter Comments
- [ ] Spezifikation Session-App: Hinweise in 5.4, 8.2 und 8.4, „Hälfte“ durch „Feld“ ersetzt
- [ ] E2E (`npm run test:e2e`): drei Felder in zwei Richtungen teilen, eines schließen, Teiler per Tastatur verschieben, Grenze der Mindestgröße
- [ ] `npm run check` grün

## Comments

- 2026-12-09: Clickdummy unter [`prototype/felder/`](../prototype/felder/README.md). Offen als Vorschlag, nicht entschieden: In Feldern unter 330 px wandern Raster-Popup und Vergrößern ins ⋯-Menü (siehe README).
