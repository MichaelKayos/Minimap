---
stage: verify
---

# 53: Hängende Aufträge in „Braucht dich“ melden

**What to build:** Aufträge, die niemand abholt oder die wegen Kreis, Wiederholung, fehlendem Provider oder fehlender Freigabe stehen, erscheinen nach einer Frist mit Grund und Aktion in „Braucht dich“ (Q47, Q111).

**Type:** task

**Blocked by:** 50, 52

**Status:** ready-for-agent

## Frage für die Triage

Welche Frist gilt je Fall, und ist sie einstellbar? Vorbild: Landline meldet nach 15 Minuten ohne Bestätigung `stalled`.

## Abnahmekriterien

- [x] Kreis, wiederholter Auftrag und wiederholte Fehler erscheinen sofort in „Braucht dich“.
  - Beleg: test · `stuck.test.ts`: `repeated-task`, `repeated-failure` und `cycle` hängen sofort · f8e9f47cc
- [x] Nicht abgeholte Aufträge und Aufträge ohne Provider oder Freigabe erscheinen nach der festgelegten Frist mit dem Wort „hängt“ und Grund.
  - Beleg: test · `stuck.test.ts`: Postfach, Provider und Freigabe erst nach 15 Minuten; eigene Frist greift ohne neues Ereignis · f8e9f47cc
  - Beleg: test · `InboxDelivery.test.ts`: Wort „hängt“ mit Grund · f8e9f47cc
- [x] Jeder gemeldete Auftrag bietet eine Aktion, die ihn aus „Braucht dich“ löst.
  - Beleg: test · `stuck.test.ts`: Abbrechen löst den Eintrag; `claims-lifecycle.test.ts`: eine nie abgeholte Nachricht lässt sich abschließen · f8e9f47cc

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-24 (Entscheidung, Nutzer): Die Frist ist 15 Minuten und in den Einstellungen der Inbox einstellbar. Kreise und wiederholte Fehler erscheinen sofort.
- 2026-12-24 · Umgesetzt in f8e9f47cc (Branch `pr-352/alltag-tickets`). Die Frist steht als „Hängt nach Minuten“ in den Einstellungen der Inbox; der Zusteller prüft sie alle 30 Sekunden mit seinem vorhandenen Takt. Eine überfällige Freigabe bleibt eine Freigabe und trägt zusätzlich „hängt“ mit Grund, ohne zweiten Hinweis. Belegte Empfänger und Grenzen der Kette gelten nicht als hängend. Die CI steht aus, der Branch ist nicht gepusht.
- 2026-12-24 · Mit `main` zusammengeführt (mehrere-konten/08): Ein nicht bereites Konto (abgemeldet, Limit, fehlend, doppelt, nicht erreichbar) steht sofort mit seinem eigenen Wort in „Braucht dich“ und nie zusätzlich als „hängt“. „Hängt“ mit Grund Provider bleibt für alles, was kein Kontozustand ist.
- 2026-12-24 · Nach einer unabhängigen Prüfung (8a1463303): Ein Commit im Hauptordner setzt die Wartezeit eines Auftrags nicht mehr zurück.
