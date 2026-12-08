---
description: "Was zeigt eine Kachel je Ort, welche Knöpfe hat sie, und welche Status-Wörter und Umbenennen-Wege gelten für Subagents und Sessions?"
---

# 09: Was zeigt eine Kachel?

**Früher:** `session-app/16`

Map: [Session-App (Minimap)](../specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

**Blocked by:** terminal/02

## Question

Beim [Spezifikation zusammensetzen](06-spezifikation-zusammensetzen.md) passen [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md) und [Regeln für fremde, laufende Sessions](03-uebernahme-regeln.md) an fünf Stellen nicht ganz zusammen:

1. **Live-Ausschnitt ohne Terminal:** Die Kachel zeigt einen Live-Ausschnitt des Terminals. Ein Terminal gibt es aber nur, solange die Session in der App offen ist (Ort *App*). Was zeigt die Kachel bei Ort *Terminal*, *Hintergrund* und *nirgends* an dieser Stelle (z. B. die letzten Zeilen aus dem Transkript, nichts, eine kleinere Kachel)? Und bleibt eine Session nach „Schließen“ mit offenem Terminal im Raster, oder ist das Terminal dann weg?
2. **Kennzeichen „extern“:** Das Layout setzt „extern“ an den Titel. Später kam der Ort als Wort unten in der Kachel dazu, und das Glossar meidet „extern“. Bleibt das Kennzeichen (dann als „fremd“?), oder ersetzt der Ort es?
3. **Knöpfe auf der Kachel:** Das Layout zeigt ✎ und ■ direkt auf der Kachel. Die Übernahme-Regeln nennen für „Beenden“ nur die Kopfzeile im Vollbild und das Rechtsklick-Menü der Kachel. Bleibt ■ auf der Kachel? Was steht sonst noch im Rechtsklick-Menü (Umbenennen, Schließen, Fortsetzen)?
4. **Status-Wörter der Subagents:** Laut [Woran erkennt die App den Status eines Subagents?](08-subagent-status.md) sind sicher nur *läuft* und *fertig* unterscheidbar, dazu *unbekannt*, wenn die Eltern-Session weg ist und `finished` fehlt. *braucht dich* gibt es nur für die ganze Session. Welche Wörter zeigt die App, und heißen sie anders als die vier Session-Status (Glossar)?
5. **Umbenennen je Ort:** Laut [Wie benennt die App eine Session um?](07-umbenennen.md) gibt es pro Ort nur bestimmte Wege: *App*: `/rename` in die eigene PTY tippen. *Nirgends*: SDK `renameSession()`. *Terminal*: kein Weg von außen. *Hintergrund*: nur kurz anhängen, `/rename` tippen und lösen (ungetestet). Was tut ✎ je Ort: benennen, gesperrt mit Hinweis („im Terminal `/rename` tippen“), oder kurz anhängen?

Ergebnis: in [spec.md](../specs/session-app.md) Abschnitt 5.3 (und 9.5) eintragen und die ⚠️-Markierung entfernen.

## Zwischenstand (2026-11-28)

Im Gespräch entschieden; noch nicht in [spec.md](../specs/session-app.md) eingetragen. Offen ist nur die Obergrenze, die auf [Wie viel Speicher kostet es, an jede Session angehängt zu bleiben?](../../terminal/issues/02-speicher-beim-anhaengen-messen.md) wartet. Fakten: [Recherche zum dauerhaften Anhängen](../research/session-app/16-dauerhaft-anhaengen.md).

1. **Live-Terminal in jeder Kachel.** Der Rahmen allein reicht nicht; man soll in jeder Kachel sehen, was gerade passiert.
   - Öffnet ein Fenster eine Umgebung, hängt sich die App an jede laufende Session mit Ort *Hintergrund* an (`claude attach`). Neue Sessions ohnehin (`--bg` + `attach`).
   - In der Kachel nur zusehen, nicht tippen. Klick = Vollbild, dort bedienen wie im Terminal.
   - Das Terminal läuft immer in voller Größe. Die Kachel zeigt davon nur die unteren Zeilen in kleiner, lesbarer Schrift, rechts abgeschnitten. Kein Neuaufbau beim Vergrößern.
   - Ort *Terminal*: Hinweis „Im Terminal `/bg` tippen, dann erscheint sie hier live.“ Nach `/bg` automatisch `attach`.
   - Ort *nirgends*: letzte Zeilen aus dem Transkript als grauer Text; Klick öffnet die Leseansicht mit „Fortsetzen“.
   - **„Schließen“ entfällt.** ◀ und Esc führen zurück ins Raster, die Session bleibt angehängt. Getrennt wird erst beim Schließen des Fensters oder Beenden der App; die App beendet dabei nur ihren eigenen `attach`-Prozess, die Sessions laufen im Hintergrund weiter.
   - Hängt eine Session schon woanders (z. B. `claude attach` in iTerm), hängt sich die App trotzdem an. Verzerrte Anzeige (eine Größe pro Session, die letzte gewinnt) wird in Kauf genommen; ⚠️-Hinweis in der Spec.
   - ❓ Obergrenze angehängter Sessions: wartet auf die Messung.
2. **Kein Kennzeichen „extern“ oder „fremd“.** Die Ort-Angabe ersetzt es.
3. **Nur ✎ direkt auf der Kachel.** „Beenden“ nur im Rechtsklick-Menü und in der Kopfzeile des Vollbilds. Rechtsklick-Menü zeigt nur, was gerade geht: Öffnen, Umbenennen, Fortsetzen (nur *beendet*), Beenden (nicht bei *beendet*).
4. **Subagent-Status:** *läuft* (Blau), *fertig* (Grau), *unbekannt* (ohne Farbe, kursiv). Bewusst andere Wörter als der Session-Status. Im [Glossar](../../../GLOSSARY.md) als „Subagent-Status“ eingetragen.
5. **✎ je Ort** (Kachel und Vollbild):
   - *App* (angehängt): tippt `/rename <name>` in die eigene PTY, nur bei *frei*. Sonst gesperrt mit „Geht, sobald die Session frei ist.“ (sonst landet der Text z. B. in einer Erlaubnis-Abfrage).
   - *nirgends*: SDK `renameSession()`.
   - *Terminal*: gesperrt, „Im Terminal `/rename` tippen.“
   - *Hintergrund* (nur kurz, bis angehängt): gesperrt. Der ungetestete Weg „kurz anhängen“ entfällt.

Beim Auflösen zusätzlich in der Spec anpassen: 5.4 (kein „Schließen“), 9.4 (Schließen), 9.5 (Umbenennen), Zeile „Status eines Subagents“ in Abschnitt 4.

## Answer

Entschieden am 2026-11-28 und in [spec.md](../specs/session-app.md) eingetragen (3.2, 5.3, 5.4, 7.1, 9.1, 9.4, 9.5, 11).

- Alle fünf Punkte so, wie im Zwischenstand oben beschrieben.
- **Obergrenze:** vorerst keine. Nach der Messung in [Wie viel Speicher kostet es, an jede Session angehängt zu bleiben?](../../terminal/issues/02-speicher-beim-anhaengen-messen.md) kostet ein `attach` etwa 135 MB und im Leerlauf keine CPU (Mac mit 32 GB). Wird es knapp, lässt sich eine Grenze nachrüsten. Die Messwerte stehen als Hinweis in Spec 5.3.
- Die Spec ist damit vollständig; der Abschnitt „Offene Punkte“ ist entfernt.
