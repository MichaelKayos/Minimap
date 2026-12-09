---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 40: Feld an der Kopfzeile verschieben

**What to build:** Ein Feld lässt sich an seiner Kopfzeile auf die Randzone eines anderen Feldes ziehen und teilt es dort. In der Mitte wird nicht getauscht.

**Type:** task

**Blocked by:** 38, 42

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Schließen und Verschieben“. Entscheidung 3 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Ziehen an der Kopfzeile:**
   - Die freie Fläche der Kopfzeile eines Feldes ist ein Griff (nicht die Knöpfe).
   - Beim Ziehen zeigen alle anderen Felder ihre vier Randzonen, das gezogene Feld keine.
2. **Ablegen:**
   - Das Feld verlässt seinen Platz wie beim Schließen und teilt das Zielfeld in der Richtung der Zone.
   - Es bleibt dasselbe Feld (gleiche ID): Ein Terminal wird nur umgehängt, eine Datei behält ihre ungespeicherten Änderungen ohne Rückfrage.
   - Das verschobene Feld wird aktiv.
3. **Äußerer Rand:** An den linken oder rechten Rand des ganzen Hauptbereichs gezogen (Streifen aus 38), wird das Feld zur Spalte über die ganze Höhe, oben oder unten zur Zeile über die ganze Breite. Es bleibt dasselbe Feld.
4. **Kein Tauschen:** Loslassen in der Mitte eines Feldes oder außerhalb tut nichts.
5. **Auch für Inhalte, die schon offen sind:** Zieht man eine Datei aus dem Explorer oder eine Session aus dem Raster-Popup, die schon in einem Feld steht, an eine Randzone, verschiebt sich das bestehende Feld dorthin (siehe 39).
6. **Mindestgröße:** wie in 38; Nachbarn geben Platz ab, dann rollt der Hauptbereich.
7. **Vergrößern:** Ist ein Feld vergrößert (42), stellt der Beginn des Ziehens zuerst die Anordnung wieder her.

## Abnahmekriterien

- [ ] Ziehen an der Kopfzeile auf eine Randzone verschiebt das Feld dorthin; der alte Platz geht an den Nachbarn
- [ ] Ein verschobenes Terminal baut sich nicht neu auf (dasselbe xterm, kein neues `attach`); eine verschobene Datei behält ungespeicherte Änderungen ohne Rückfrage
- [ ] Ein Feld an den äußeren linken oder rechten Rand gezogen wird zur Spalte über die ganze Höhe, an den oberen oder unteren zur Zeile über die ganze Breite; sein alter Platz geht an den Nachbarn (E2E)
- [ ] Loslassen in der Mitte oder außerhalb ändert nichts
- [ ] Datei oder Session, die schon in einem Feld steht, an eine Randzone gezogen: Das bestehende Feld verschiebt sich, es entsteht kein zweites
- [ ] Ziehen aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her
- [ ] Knöpfe der Kopfzeile (✕, Vergrößern) starten kein Ziehen
- [ ] Unit-Test: Verschieben im Modell (auch in eine Teilung hinein, aus der das Feld kommt); E2E (`npm run test:e2e`): Feld per Kopfzeile verschieben
- [ ] `npm run check` grün

## Comments
