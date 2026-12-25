---
stage: verify
---

# 13: Entwurf zu G5: Ziel je Art von Beitrag und die Importe ohne Stufe

**What to build:** Der Entwurf nennt für jede Art von Beitrag das Ziel (Ansicht, Beitrag einer Region oder Fähigkeit), beschreibt Ansichtsregister und Ansichts-Vertrag als Schnittstelle und beantwortet die Importe des Rahmens, für die der Plan keine Stufe hat.

**Type:** task

**Blocked by:** 12

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Vorarbeit · Entscheidungen 20, 36, 40, 58, 59, 60, 65, 66

**Anforderungen:** A2, A7

Skills: `technical-discovery`, danach `target-architecture` in Ticket 14. Grundlage: [Nachzählung](../research/nachzaehlung-rahmen-plan.md), [Zuordnung](../research/zuordnung-stores-composables.md), Befund aus Ticket 12.

## Abnahmekriterien

- [x] Eine Tabelle im Plan (Abschnitt „Entwurf“) nennt für jede Art von Beitrag aus `src/renderer/src/plugins/define.ts` und `src/shared/plugins/define.ts` das Ziel: Ansicht, Beitrag einer Region oder Fähigkeit, mit dem Bereich, der sie liest.
  - Prüfung: review · Jede Art genau einmal, keine ohne Ziel · manual
  - Beleg: manuell · Plan, „Ziel je Art von Beitrag“: 25 Zeilen, gegen beide `define.ts` abgeglichen · ba5baa30f
- [x] Der Ansichts-Vertrag steht als TypeScript-Skizze im Plan: Daten einer Ansicht (Typ-ID, Lader, Schema der Angaben, ersetzbar, Lebensdauer, alter Name) und was die Ansicht vom Rahmen bekommt und ihm meldet (Fokus, Esc, Verlauf, Name im Tab, Ansage, Rückfrage, „braucht dich“).
  - Prüfung: review · Skizze deckt A3, A5, A8, A15, A16, A18 · manual
  - Beleg: manuell · Plan, „Ansichts-Vertrag“ mit Zeile „Deckung“ · ba5baa30f
- [x] Für jeden Import, den die Nachzählung unter „keine Stufe“ und „Stufe unklar“ führt, steht der Weg fest: welches Ticket ihn löst oder welche Art von Beitrag er braucht. Die Tickets 62, 64, 65 und 66 sind danach nachgeführt und verlassen `needs-info`, oder der Kommentar sagt, was fehlt.
  - Prüfung: review · Liste Import → Ticket, 48 Zeilen · manual
  - Beleg: manuell · `research/importe-ohne-stufe.md`: 48 Zeilen, per Skript gegen den Code geprüft, 13 erledigt und 35 offen; 62, 64 und 65 verlassen `needs-info`, 66 nennt im Kommentar, was fehlt · ba5baa30f
- [x] Offene Fragen zu G5 aus dem Plan sind beantwortet oder dem Nutzer als Frage gestellt: das Whiteboard als Überlagerung, Einrichtung und Start, die Bausteine der Suche und die Diff-Komponenten in `ui/`. Titel und Statuswort (Entscheidung 65) und der Behälter für den Stapel des Fensters (Entscheidung 66) stehen in der Skizze.
  - Prüfung: review · Abschnitt „Offene Fragen“ des Plans nachgeführt · manual
  - Beleg: manuell · Entscheidungen 83 bis 89; „Offene Fragen“ nachgeführt; `describe` (65) und `windowStack` (66) in der Skizze · ba5baa30f

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-24, Person: Der Entwurf braucht Urteile des Nutzers und läuft in einer Sitzung mit ihm (Entscheidung 70).
- 2026-12-25, seit #79 gehört auch `boardEditor` in die Tabelle (Befund in Ticket 62), dazu `search`, `add.popup` und `overviewLink` eines Ribbon-Bereichs (Ticket 28).
- 2026-12-25, Entwurf: steht im Plan unter „Ziel je Art von Beitrag“ (25 Arten, `panes` in zehn Namen aufgeteilt, dazu zwei aus #369), „Ansichts-Vertrag“, „Rechte Leiste“ und „Teile für das ganze Fenster“. Weg je Import: [Importe ohne klare Stufe](../research/importe-ohne-stufe.md), 48 Zeilen, davon 13 schon erledigt.
  - Sieben offene Fragen hat Luis beantwortet: Entscheidungen 83 bis 89.
  - 62, 64 und 65 verlassen `needs-info`; 62 ist geteilt in 62 und 79 bis 82. 66 wartet noch auf das Ja zu den Wegen, die nur der Entwurf vorschlägt.
  - Offen: Messweise und heutiger Wert zur Grenze von 100 ms (Ticket 22). Für die Zone „neutral“ prüft kein Werkzeug, ob sie Bereiche importiert (Tickets 64 und 65 lösen die zwei neuen Fälle, das Werkzeug ist Ticket 78).
- 2026-12-25, Person: Entwurf angenommen, sechs weitere Wege als Entscheidung 90; 66 verlässt damit `needs-info`.
