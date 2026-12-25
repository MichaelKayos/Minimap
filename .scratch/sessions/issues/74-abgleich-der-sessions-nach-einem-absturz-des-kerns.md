# 74: Abgleich der Sessions nach einem Absturz des Kerns

**What to build:** Nach einem Absturz gleicht der Kern beim Start jeden Eintrag ab, bevor wieder jemand in eine Session schreibt, und setzt nichts von selbst fort.

**Type:** task

**Blocked by:** 71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 105

**Anforderungen:** A24, A25

Heute lebt die Reservierung nur im Speicher (`src/main/providers/ownership.ts`), und der Code meldet für einen solchen Lauf schon `unclear` (`src/main/adapters/platform/claude-print-process.ts`).

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143). Das Wecken angehaltener Workflow-Läufe aus diesem Pull Request läuft erst nach dem Abgleich; der Abgleich selbst setzt nichts fort.

## Abnahmekriterien

- [ ] Beim Start gilt jeder Eintrag, der zuletzt lebte, als `unreconciled`, bis sein Backend ihn bestätigt oder als beendet meldet; laufende native Läufe werden `connection-lost`.
  - Prüfung: standard · Test mit einer Ablage, die mitten im Lauf endet · manual
- [ ] Ein Lauf, dessen Prozess nicht nachweislich beendet ist (etwa ein abgelöst gestartetes `claude -p` unter Unix), steht als `unclear`. Für diese Session vergibt das Register keine Reservierung, bis der Prozess endet oder der Nutzer entscheidet.
  - Prüfung: critical · Test mit einem überlebenden Prozess aus `tests/fakes/` · manual
- [ ] Kein Lauf wird von selbst fortgesetzt. Terminal-Sessions im Hintergrund laufen weiter und stehen wieder im Register.
  - Prüfung: standard · Test beider Arten · manual
- [ ] Die Oberfläche zeigt `unclear` als Wort aus dem Katalog `src/shared/i18n/`, in beiden Sprachen und ohne Hinweissatz.
  - Prüfung: review · Komponententest und Live-Prüfung · manual

## Comments
