# 116: Bug: In schmaler Breite ragen Modell und Aufwand unten aus dem Composer

**What to build:** Ist die rechte Leiste oder ein Feld schmal, bricht die Auswahl von Modell und Aufwand auf mehrere Zeilen um, der Knopf bleibt aber eine Zeile hoch; der Text läuft unten aus dem Composer.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der Knopf `.selection` in `src/renderer/src/components/sessions/NativeOptions.vue` darf umbrechen (`white-space: normal`, `overflow-wrap: anywhere`, `flex-wrap: wrap`). `native-composer.css` setzt für jeden Knopf der Leiste zugleich `height: 26px`. Eine zweite Zeile hat keinen Platz, und der Aufwand steht als Letztes unten.

Gemessen mit dem Modell „claude-sonnet-5“ und dem Aufwand „Standard“; die Zahl sagt, wie weit der Aufwand unter der Unterkante des Composers endet:

| Breite | Chat mit laufendem Auftrag, alle Knöpfe | nur +, Zugriff, Modell und Senden |
| --- | --- | --- |
| 480 px | 2 px | passt |
| 380 px | 37 px | passt |
| 252 px (Standard der rechten Leiste) | 215 px | 2 px |
| 200 px (kleinste Breite) | 188 px | 37 px |

Im Chat bricht der Name bei 252 px auf einzelne Zeichen um, der Knopf ist noch 26 px breit.

## Was passieren sollte

Modell und Aufwand bleiben in jeder erlaubten Breite im Composer. Ist zu wenig Platz, kürzt sich die Anzeige; der volle Name steht im Titel und im Namen für Vorleser, wie heute.

## Schritte zum Nachstellen

1. Die rechte Leiste öffnen und auf die kleinste Breite ziehen.
2. Ein Modell mit wählbarem Aufwand wählen.
3. Die Unterkante des Composers ansehen: Der Aufwand steht darunter, bei langem Modellnamen bis in die Statuszeile.

## Abnahmekriterien

- [ ] Ein Test im Browser misst, dass der Inhalt der Knopfleiste in der Höhe im Composer bleibt: vor der Änderung rot, danach grün bei 480, 380, 252 und 200 px.
  - Prüfung: standard · `tests/web/native-sidebar.web.mjs` um die Höhe ergänzen, `checkWidth` misst nur die Breite; Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Ebenso geprüft: ein langer Modellname und eine laufende Session, die die meisten Knöpfe zeigt.
  - Prüfung: standard · Je Fall eine Messung · manual
- [ ] Knöpfe bleiben bedienbar: keiner überdeckt den anderen, Modell und Aufwand lassen sich in jeder Breite wählen.
  - Prüfung: standard · Menü bei 200 px mit Maus und Tastatur geöffnet · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr, in der leeren rechten Leiste und mit einem Chat darin.
  - Prüfung: standard · Bildschirmfoto je Fall · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-83, P2, hält nicht auf), dort auf `cda558bca` im E2E-Bau in der schmalen rechten Leiste gesehen und schon auf `f7e1724df` so.
- 2026-12-25, bestätigt auf `24bb78bbf` und weiter gefasst: gemessen im Chromium mit `npm run dev:web` (`?view=native&sidebar=claude`), Breite des Chats und Modellname von Hand gesetzt. Es trifft auch einen Chat in einem schmalen Feld. Die rechte Spalte der Tabelle blendet im selben Chat die übrigen Knöpfe aus und steht damit nur näherungsweise für die leere Leiste; diese selbst und die Statuszeile hier nicht gesehen.
- Verwandt, erledigt und nur in der Breite: testarchitektur/84 (Verlauf bei 380 px).
