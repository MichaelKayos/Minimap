---
stage: verify
---

# 15: Prüfungen des Plans und Urteil zu G2, G3 und G5

**What to build:** Der Plan wird ein drittes Mal unabhängig geprüft, dazu nach Qualitätsmerkmalen; danach gibt der Nutzer sein Urteil zu G2, G3 und G5.

**Type:** review

**Blocked by:** 13, 14

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Vorarbeit · Entscheidung 59

**Anforderungen:** A2, A7

Die Gates sind beim Schneiden offen (Entscheidung 59). Dieses Ticket blockiert jedes Bau-Ticket ab Stufe 1; Stufe 0 und der Versuch (Ticket 12) laufen vorher.

## Abnahmekriterien

- [x] `review-plan` läuft in frischem Kontext mit den Schwerpunkten `problem` und `anforderungen`; der Bericht liegt unter `docs/review/`.
  - Prüfung: review · Bericht mit Urteil je Gate · manual
  - Beleg: manuell · [Bericht](../../../docs/review/plan-app-rahmen-als-huelle-2026-12-25.md) · 9778abb16
- [x] `review-quality-attributes plan` läuft; der Bericht liegt unter `docs/review/`.
  - Prüfung: review · Bericht mit Befunden nach Schwere · manual
  - Beleg: manuell · [Bericht](../../../docs/review/qualitaet-app-rahmen-als-huelle-2026-12-25.md) · 9778abb16
- [x] Jeder Befund P0 ist mit einer Entscheidung des Nutzers beantwortet oder als Ticket geschnitten; betroffene Tickets sind nachgeführt.
  - Prüfung: review · Liste Befund → Entscheidung oder Ticket im Kommentar · manual
  - Beleg: manuell · Der eine P0 (A21 gegen A10) → Entscheidungen 95, 115 und 116, Tickets 27, 29 und 34; Liste im Kommentar · ecd07290e
- [x] Unter `## Gates` des Plans stehen G2, G3 und G5 mit Urteil, Datum und dem Nutzer als Entscheider.
  - Prüfung: critical · Der Nutzer trägt das Urteil selbst ein oder bestätigt es im Kommentar · manual
  - Beleg: manuell · G2, G3 und G5 am 25.12.2026 „erfüllt, mit Auflage“, vom Nutzer in der Sitzung bestätigt · ecd07290e

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, drei frische Subagenten auf `9778abb16`. Empfehlungen: G2 erfüllt (kein P0, fünf P1), G3 nicht erfüllt (ein P0, fünf P1), G5 nicht erfüllt (kein P0, acht P1). Nachgeprüft: der P0 (A21 gegen A10, an `settings.test.ts` und `tab-memory.node.test.ts`), die 217 Importe ohne Ersatz, das Schema in `stored-tabs.ts` und die Commits je Woche. Das Urteil je Gate gibt der Nutzer.
- 2026-12-25, Person: Urteil „weiter so, passt soweit“ auf den Vorschlag der Sitzung: G2 erfüllt mit Auflage, G3 nicht erfüllt, G5 nicht erfüllt. Kein Bau-Ticket ab Stufe 1 beginnt, bis G3 und G5 erfüllt sind.
- 2026-12-25, Person: Entscheidungen 95 bis 102 zu den Befunden (Testregel, Reihenfolge, Dienste, ältere App, Schwellen, Parken, Laden, Terminal im Übergang). 91 bis 94 stehen auf `pr-357/entscheidungen-91` im Fork und sind hier noch nicht gemergt. Anforderungen, Entwurf, ADR und Tickets sind noch nachzuziehen.
- 2026-12-25, Person: „ja“ zu den acht Vorschlägen (Entscheidungen 103 bis 110) und zum Merge von `pr-357/entscheidungen-91` (91 bis 94). Plan, ADR 0060, Zielarchitektur, Glossar und Tickets sind nachgezogen; neu ist Ticket 83. Von der Sitzung ergänzt, noch nicht einzeln bestätigt: die schmale API ohne Props (`frame-api.ts`) und die Plätze für „Alles einklappen“, „Neu“, „Im Explorer zeigen“ und die Reiter des Studios.
- 2026-12-25, Nachprüfung auf `2de02e42a` ([Bericht](../../../docs/review/nachpruefung-app-rahmen-als-huelle-2026-12-25.md)): G3 Empfehlung „erfüllt“, kein P0, vier P1; G5 Empfehlung „nicht erfüllt“, kein P0, vier P1. Urteil der Person steht aus. Die zwei Ergänzungen der Sitzung sind bestätigt (Entscheidung 111).
- 2026-12-25, Person: „ok“ zu sieben Lösungen (Entscheidungen 112 bis 118) und zum Urteil: G3 „erfüllt, mit Auflage“, G5 „nicht erfüllt“, bis ein frischer Prüfer die vier P1 aus G5 noch einmal angesehen hat. Befund → Stelle: G5-1 und Rückfrage → 113, Ticket 23 · G5-2 → 114, Tickets 34 und 36 · G5-3 und G3-4 → 117, 118, Tickets 25, 62, 63, 84 · G5-4, G3-1 und G3-2 → 115, 116, Tickets 28, 29, 34, 36, 48, 79, 80 · G3-3 → 112, Ticket 23. Die P2 sind im Plan, im ADR 0060 und in den Tickets berichtigt.
- 2026-12-25, Person: „ok“ zur Regel für stilles Sichern, zu sechs kleineren Punkten (Entscheidungen 119 und 120) und zum Urteil G5 „erfüllt, mit Auflage“. Zweite Nachprüfung auf `c4557de83` ([Bericht](../../../docs/review/nachpruefung-g5-app-rahmen-als-huelle-2026-12-25.md)): kein P0, ein P1, damit beantwortet. Die Auflagen zu G2, G3 und G5 sind im Plan und in den Tickets eingetragen. Prüfspalte; schließen tut der Nutzer.
- 2026-12-25, `pr-357/stand` (`76be9f239`, mit `main` samt #333, #351 und #378) gemergt; Konflikte in Plan, Zielarchitektur und den Tickets 21 und 25 mit beiden Seiten gelöst. Neu berücksichtigt: der leise Wechsel für Agenten (`quiet`) und 15 gemeldete Importe. Offen für den Nutzer, aus Ticket 21: ob die Zeile zu `autopilot-template.ts` erst mit Ticket 62 fällt.
- 2026-12-25, Prüfspalte. Grenze: Alle drei Prüfungen liefen vor dem Merge von `main`. `main` änderte `view-transitions.ts` und `leave-guards.ts` (leiser Wechsel, `pageGuarded`); der Vertrag ist gegen diesen Stand nur von der Sitzung abgeglichen, nicht neu geprüft. Auch offen für den Nutzer: `quiet` in `navigate`, eine Ergänzung der Sitzung.
- 2026-12-25, Person: „lass vor dem bau nochmal main prüfen“. Zwei frische Subagenten haben den Vertrag gegen den Merge mit `main` (`2aa834abd`) geprüft: kein P0, acht verschiedene Punkte P1 ([Rückfrage und Navigation](../../../docs/review/abgleich-main-rueckfrage-navigation-app-rahmen-2026-12-25.md), [Gemerktes und neue Inhalte](../../../docs/review/abgleich-main-inhalte-app-rahmen-2026-12-25.md)). Person: „ja“ zu den Entscheidungen 125 bis 128. Ein Teil steht als Kriterium in den Tickets 23, 25 und 27, der Rest als offener Punkt in 27, 28, 49, 72 und 84. #336 (`b26e44f0d`) ist nur am Rahmen abgeglichen. Die zwei früheren Kommentare mit „offen für den Nutzer“ (`quiet`, Zeile zu `autopilot-template.ts`) sind mit den Entscheidungen 122 und 123 beantwortet.
