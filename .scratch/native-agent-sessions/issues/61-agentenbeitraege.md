---
stage: build
---

# 61: M15 · Vorschläge und direkte Agentenbeiträge verarbeiten

**What to build:** Fachliche Beiträge mit Herkunft und konfigurierbarer Zustimmung verarbeiten.

**Type:** task

**Blocked by:** 60

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Bei Standardrechten Fortschritt, betroffene Dateien, Testergebnisse und erledigte Aufgaben automatisch nachführen. Agentenaussagen nicht als geprüfte Messungen ausgeben.
- [x] Ziele, Anforderungen, Architektur, Entscheidungen, Blocker, offene Aufgaben, nächste Schritte und verworfene Ansätze standardmäßig vorschlagen. Zwei Vorschläge unabhängig entscheiden.
- [x] Ablehnen verändert keinen verbindlichen Inhalt. Annahme prüft Basis, Zustand und Rechte erneut. Bewusst erlaubte direkte Änderungen bleiben auf das Schreibziel begrenzt.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D03, D04, D09, D20, D21, D23, D43](../specs/m15-entscheidungen.md) · Dachkriterien 39.17, 39.28

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 7 (6d932c9ce bis 8a6cadac5, Merge des Feature-Branchs 70be1e06f, Merge 25580c845), Prüfung am Ende. Offene Punkte stehen in der Sammelliste im [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (genau ein Schreibziel je Session auch in den Freigaben, abgelöste Zielfreigabe entfällt, S-21, D12; `work-context-sessions.test.ts`, `mcp-access.test.ts`). Offen: 61.1, echte Agentenbeiträge gibt es nur über MCP aus Claude-Terminals, native Adapter melden `unsupported`. Grenzen: Ablehnen im pausierten Stand erlaubt der Bestand, die Oberfläche sperrt; eine abgehakte Aufgabe steht bis zur Annahme offen und erledigt. Von Hand: Beitrag eines echten Agenten über MCP mit Standardrechten. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
