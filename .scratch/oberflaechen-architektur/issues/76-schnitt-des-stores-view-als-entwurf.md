# 76: Schnitt des Stores `view` als Entwurf

**What to build:** Bevor Ticket 02 den Store `view` teilt, steht der Schnitt als Entwurf: welche Stores, welche Mitglieder, wer wen kennt.

**Type:** task

**Blocked by:** –

**Status:** wontfix

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Vorarbeit · Entscheidungen 17, 31, 53

**Anforderungen:** A17

Blockiert Ticket 02, das Ticket 25 (schmale API) blockiert. Der Nutzer liest den Entwurf nach Lauf 1; Ticket 02 gehört deshalb erst in Lauf 2 (Entscheidung 75). Vorbild: oberflaechen-architektur/11.

## Abnahmekriterien

- [ ] `research/schnitt-store-view.md` nennt die Stores, die Mitglieder je Store und wer wen kennt, ohne Kreis; jedes Mitglied des heutigen `return` von `stores/view.ts` steht genau einmal darin, `stores/view-tabs.ts` und `stores/view-history.ts` sind mitgezählt.
  - Prüfung: standard · Zählung der Mitglieder im Entwurf stimmt mit dem `return` · manual
- [ ] Der Schnitt hält Entscheidung 31 ein: Eine Datei außerhalb des Rahmens importiert nach dem Schnitt keinen neuen Store des Rahmens; sie bleibt bei `stores/view`, bis ihr Bereich auf die schmale API umsteigt.
  - Prüfung: review · Entwurf nennt, was `stores/view.ts` weiter herausgibt · manual
- [ ] Kein Store gibt mehr als etwa 30 Mitglieder zurück, keine Datei liegt nach dem Schnitt über 300 Codezeilen; wo das nicht aufgeht, steht der Grund.
  - Prüfung: standard · Schätzung je Datei im Entwurf · manual
- [ ] Kein Code unter `src/` ist geändert.
  - Prüfung: standard · `git diff main --stat -- src` ist leer · test

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, entfällt: Ticket 02 ist auf `main` schon gebaut (Commit `45709bd52`, Stufe `verify`), der Schnitt des Stores steht dort fest. Ein Entwurf davor ist überholt (Luis, Entscheidung 77).
