---
stage: build
---

# 65: M15 · Verbrauch nach verwendeter Quelle ausweisen

**What to build:** Übermittelte Fassungen im bestehenden Kontext-Popover nachvollziehbar darstellen.

**Type:** task

**Blocked by:** 63

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Grundkontext, Entwurf und nachgeladene Inhalte unterscheiden. Bei geänderter Quelle bleibt die tatsächlich verwendete Fassung sichtbar.
- [x] Anbieterwerte und Schätzungen getrennt markieren, fehlende Anteile unbekannt lassen. Keine scheinpräzise Aufteilung aus Differenzen oder Gleichsetzung mit Abrechnung; Übermittelt, Belegt und Abgerechnet als drei getrennte Werte ohne Hinweissatz (N4).
- [ ] Nach Modellwechsel, Verdichtung und Widerruf keine veralteten Belegungen als aktuell und keine geschützten Inhalte in der Historie zeigen.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D07, D14, D40](../specs/m15-entscheidungen.md) · Dachkriterien 37.01

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 8 (8c8263c80, 5c995f310, Merge 4b2c5021a), Prüfung am Ende. Kein eigener Bestand, kein Schemaschritt. Gesendeter Inhalt zeigt „Umfang unbekannt“ (Clickdummy: „geschätzt 1.600“), weil Verwendungen keine Größe speichern. Offen: `work-context-sources.changed` fehlt nach `settleSources` (offenes Popover bleibt bei reinem Quellversand auf „Noch nicht gesendet“); kein eigener Test für Verdichtung.

18.12.2026 · Gesamtprüfung: Nacharbeit: 7edf7e853 (Abrechnung jedes Versands geht an alle Fenster, das offene Popover zeigt die verbrauchte Fassung, `work-context-settled.test.ts`), 4d4f7c3ab („Zugriff widerrufen“ im Popover, S-37). Offen: 65.2, Hinweis „Übermittlung ≠ Belegung ≠ Abrechnung“ fehlt, ein Test schließt ihn aus (S-48, Spec-Klärung gegen „keine Erklärtexte“). 65.3, kein Test für Verdichtung. Grenze: gesendeter Inhalt zeigt „Umfang unbekannt“. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit H zu 65.2 (N4, S-48): 96ab3018c zeigt „Übermittelt“, „Belegt“ und „Abgerechnet“ als drei getrennte benannte Werte. Ein fehlender Wert heißt „Unbekannt“, einen ≠-Hinweissatz gibt es nicht. Tests: `context-transmitted.node.test.ts`, `NativeContextTransmitted.test.ts`. 65.2 ist abgehakt. Offen bleibt 65.3: Es gibt keinen Test für die Verdichtung. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
