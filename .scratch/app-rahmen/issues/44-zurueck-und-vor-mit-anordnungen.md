---
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/30-zurueck-und-vor-in-der-titelzeile.md
---

# 44: Zurück und Vor mit Anordnungen

**What to build:** Zurück und Vor stellen ganze Anordnungen wieder her. Ein neuer Eintrag entsteht beim Teilen, Schließen, Verschieben und Ersetzen, nicht beim Wechsel des aktiven Feldes, beim Ziehen eines Teilers oder beim Vergrößern.

**Type:** task

**Blocked by:** 40, 42, 43

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Zurück und Vor“. Entscheidung 17 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute hält ein Eintrag „offen“ in `view-history.ts` `primary` und `second` mit aktiver Hälfte, und `viewKey` vergleicht per `JSON.stringify`. Nach 37 hält er den Baum. Wiederhergestellt wird in `use-view-history.ts`, bisher über `split.drop` und `openSessionAtEdge`. Seit PR 20 trägt `via` auch das geöffnete Epic (`epic`, workflow-board/49); das bleibt so.

## Was gebaut wird

1. **Eintrag:**
   - Baum der Anordnung mit Inhalten und aktivem Feld, ohne Anteile der Teiler.
   - Für den Vergleich zählt nur, was den Aufbau ausmacht. Ein Wechsel des aktiven Feldes allein erzeugt keinen neuen Eintrag, sondern aktualisiert den aktuellen.
2. **Neue Einträge** beim Teilen, Schließen, Verschieben und Ersetzen eines Feldes. Keine beim Ziehen eines Teilers, beim Vergrößern (42) und beim Wechsel des aktiven Feldes.
3. **Wiederherstellen:**
   - Zurück und Vor bauen die Anordnung aus dem Eintrag auf. Inhalte, die es nicht mehr gibt, fallen weg wie beim Laden in 43.
   - Hat eine Datei, die dabei ihr Feld verlässt, ungespeicherte Änderungen, kommt die Rückfrage. „Abbrechen“ bricht den Schritt im Verlauf ab.
   - Die wiederhergestellte Anordnung ist danach die aktuelle und wird gemerkt.
   - Die Teiler stehen bei wiederhergestellten Teilungen in der Mitte.
4. **Ticket 30** bekommt unter Comments einen Hinweis: Der Eintrag „offen“ ist jetzt die Anordnung.

## Abnahmekriterien

- [ ] Teilen, Schließen, Verschieben und Ersetzen erzeugen je einen Eintrag; Zurück stellt die vorige Anordnung mit ihrem aktiven Feld wieder her (Unit-Test in `view-history`, E2E mit `npm run test:e2e`, drei Schritte)
- [ ] Wechsel des aktiven Feldes, Ziehen eines Teilers und Vergrößern erzeugen keinen Eintrag
- [ ] Rollt der Hauptbereich, ist das aktive Feld nach dem Wiederherstellen im Bild
- [ ] Wiederherstellen mit ungespeicherten Änderungen einer verdrängten Datei fragt nach; „Abbrechen“ lässt Anordnung und Verlauf unverändert
- [ ] Inhalte, die es nicht mehr gibt, fallen beim Wiederherstellen weg, ohne Fehler
- [ ] Die Grenze von 50 Einträgen und das Zurücksetzen beim Wechsel der Umgebung bleiben
- [ ] Hinweis in Ticket 30
- [ ] `npm run check` grün

## Comments
