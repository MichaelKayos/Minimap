---
stage: verify
---

# 07: Am Rechner in neuem Chat fortsetzen

**What to build:** Aus einer Session, die man nur liest, beginnt ein getrennter nativer Chat mit ausgewählten Teilen ihres Verlaufs.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 2, 8

**Anforderungen:** A3, A4

## Hinweise zum Bau

- Entwurf: `prototype/leseansicht/FortsetzenDialog.vue`. Bau die Zusammenstellung im Hauptprozess so, dass 11 sie vom Handy nutzt.
- Verlauf aus `list.sessionHistory`, dann `claimFolder` und `openLinked` (`src/main/sessions/native-sessions.ts`). `createHandoffs.send` verlangt eine native Quelle und passt nicht.

## Abnahmekriterien

- [x] Der Dialog bietet Teile der Session, Auftrag, Ordner, Modell und Berechtigungen; der Chat öffnet sich neben der Leseansicht.
  - Prüfung: standard · Komponententest und E2E-Ablauf · studio
  - Beleg: test · tests/unit/renderer/src/components/sessions/SessionHandoverDialog.test.ts („bietet Teile, Auftrag, Ordner, Modell und Berechtigungen und startet den Chat neben der Leseansicht“) · 19248692c
  - Beleg: test · tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/in-neuem-chat-fortsetzen.e2e.mjs („Der neue Chat steht mit Auftrag und Zitat neben der Leseansicht, die Vorlage bleibt unberührt“) · 19248692c
- [x] Läuft die Vorlage, ist ein neuer Worktree vorgewählt.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/components/sessions/SessionHandoverDialog.test.ts („legt für eine Vorlage (%s) einen neuen Worktree an und startet dort“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/ContinueChat.test.ts („wählt bei Status %s einen neuen Worktree vor“) · 19248692c
- [x] In die Vorlage wird nichts geschrieben, sie wird weder beendet noch fortgesetzt.
  - Prüfung: critical · Test: kein Aufruf an die Vorlage · manual
  - Beleg: test · tests/unit/renderer/src/components/sessions/SessionHandoverDialog.test.ts („schickt nichts an die Vorlage: kein Fortsetzen, kein Beenden, kein Auftrag an ihre ID“) · 19248692c
- [x] Scheitert der Start, bleiben Auftrag und Auswahl stehen, mit dem Grund als Wort.
  - Prüfung: standard · Test mit belegtem Ordner und fehlender Anmeldung · manual
  - Beleg: test · tests/unit/renderer/src/components/sessions/SessionHandoverDialog.test.ts („bei belegtem Ordner“, „bei fehlender Anmeldung“) · 19248692c

## Comments

- Gebaut in Welle 2 (98947a4d6, 7fcdc90bf, 92b0e5644), Prüfung am Ende. Die Journey `in-neuem-chat-fortsetzen` läuft erstmals in der CI.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Der E2E-Ablauf nutzt einen Ersatz-Anbieter.
