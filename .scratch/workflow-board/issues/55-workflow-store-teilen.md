# 55: `stores/workflow.ts` nach Aufgabe teilen

**What to build:** stores/workflow.ts nach Aufgabe teilen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.4, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.4; Review 6. **Was:** `stores/workflow.ts` (heute 1.512 Zeilen; im Review 1.543) nach Aufgabe teilen: Stand und Konfiguration, Schreiben von Tickets, Vorlagen, Dialoge, Navigation. Kein Store gibt mehr als etwa 30 Mitglieder zurück. Verhalten unverändert. **Geprüft:** seit dem Review um 150 Zeilen gewachsen; Modell `opus`, weil der Schnitt entschieden werden muss.

## Abnahmekriterien

- [ ] Keine Store-Datei über 500 Zeilen; die Tests laufen ohne inhaltliche Änderung (nur Importe).
- [ ] fallow führt `stores/workflow.ts` nicht mehr als Ziel.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
