# 53: Hängende Aufträge in „Braucht dich“ melden

**What to build:** Aufträge, die niemand abholt oder die wegen Kreis, Wiederholung, fehlendem Provider oder fehlender Freigabe stehen, erscheinen nach einer Frist mit Grund und Aktion in „Braucht dich“ (Q47, Q111).

**Type:** task

**Blocked by:** 50, 52

**Status:** needs-triage

## Frage für die Triage

Welche Frist gilt je Fall, und ist sie einstellbar? Vorbild: Landline meldet nach 15 Minuten ohne Bestätigung `stalled`.

## Abnahmekriterien

- [ ] Kreis, wiederholter Auftrag und wiederholte Fehler erscheinen sofort in „Braucht dich“.
- [ ] Nicht abgeholte Aufträge und Aufträge ohne Provider oder Freigabe erscheinen nach der festgelegten Frist mit dem Wort „hängt“ und Grund.
- [ ] Jeder gemeldete Auftrag bietet eine Aktion, die ihn aus „Braucht dich“ löst.

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
