---
stage: verify
---

# 70: M15 · Bestätigte Fortsetzung in neuem Chat anbieten

**What to build:** Unabhängig von nativer Verdichtung einen bearbeitbaren Übergabeentwurf anbieten.

**Type:** task

**Blocked by:** 62, 64, 65

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Mit und ohne native Fähigkeit verfügbar. Grundkontext prüfen, redigieren und Empfänger wechseln. Nachgeladene Details nur bei erneuter ausdrücklicher Auswahl.
- [x] Abbrechen erhält Quellchat und Arbeitsstand. Entwurf öffnen sendet nichts. Erst ausdrücklicher Auftrag übermittelt einmalig die bestätigte Fassung.
- [x] Zwischenzeitlicher Widerruf erzwingt neue Prüfung. Gespräch und bestehende Entwürfe bleiben nach Neustart lesbar.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D07, D22, D36, D37, D41](../specs/m15-entscheidungen.md) · Dachkriterien 38.02

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 9 (d110902a4 bis 8fe74ee61, Merge des Feature-Branchs f2a34a59a, Merge de08541c0), Prüfung am Ende. Schemaschritt 14 (`continuations`, im Löschplan). Bestätigter Text als Zusammenfassung (64), Anhang `minimap-continuation.md`, Prüfung beim Versand wie 58. Verwaiste Vormerkung wird beim Öffnen als ungewiss abgerechnet; danach hält der Chat den Versand bis zur neuen Prüfung. Offen: beim Löschen des Arbeitsstands verschwindet der Übergabe-Chip ohne „Quelle gelöscht“.

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (Abrechnung nach dem Anbieter als ungewiss; vorläufige Freigabe der Fortsetzung nur lesend; gelöschter Stand zeigt am Übergabe-Chip „Quelle gelöscht“, `work-context-deletion-continuation.test.ts`). Alle Kriterien belegt. Grenze: `canSend` übersieht eine gesperrte Fortsetzung (Senden antwortet `wrong-request`). Von Hand: Empfang beim echten Anbieter. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Nacharbeit G zu N5 (97748ffb4, 1d7fa0e3e): Ein Speicherfehler vor dem Start beim Anbieter gilt bei einer Fortsetzung als abgelehnt, der Anhang bleibt; erst nach dem Start gilt der Ausgang als ungewiss. Test: `continuations.test.ts`, dazu `native-work-context.test.ts` (Route). Alle Kriterien bleiben abgehakt, das Ticket bleibt in der Prüfspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
