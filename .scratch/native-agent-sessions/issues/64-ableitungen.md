---
stage: verify
---

# 64: M15 · Zusammenfassungen und redigierte Texte schützen

**What to build:** Zusammenfassungen vor dem Erstellen filtern und als abgeleitete Dokumente behandeln.

**Type:** task

**Blocked by:** 61, 63

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Lokalen Überblick ohne Anbieter erzeugen. Bei Agentenauftrag ausschließlich für Empfänger und Zweck zulässige Quellen übergeben.
- [x] Quellen, Abschnitte, Versionen, Ersteller, Zeitpunkt und Zweck je Dokument prüfen. Bei unklarer Herkunft keine automatische Weitergabe; eine freigegebene redigierte Fassung bleibt gesperrt, bis die Quelle neu bestätigt ist (N2). Veraltete Texte kenntlich machen.
- [x] Wird eine Quelle privat, betroffene Ableitung vor Verwendung sperren oder sicher neu erstellen. Bewusst redigierter Text erfordert eigene Freigabe und ändert kein Quellrecht.

## Comments

Welle 3 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D09, D17, D25, D36, D37](../specs/m15-entscheidungen.md)

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 8 (851f57e05 bis d2401b122, Merge f25640b9c), Prüfung am Ende. Schemaschritt 10 (`derivations`). Reiter „Ableitungen“ ist eine Entwurfsentscheidung (kein Clickdummy-Bildschirm). `summaryMaterial`, `summarize`, `useDerivation` sind Nahtstellen für 66, 67, 70, 72 und haben noch keinen Aufrufer. Keine eigenen Ereignisse.

18.12.2026 · Gesamtprüfung: Nacharbeit: ebbf10905 (Ableitungen geben Teile an eigene Komponenten ab). Offen: 64.2, eine freigegebene redigierte Fassung gilt bei unklarer Herkunft weiter als verwendbar (S-38, Spec-Klärung, sonst Code in `derivationStatus`). Grenzen: ein Überblick des Nutzers bleibt „Aktuell“, wenn ein Abschnitt privat wird (Agent und Export bleiben gesperrt); `summaryMaterial`/`summarize` ohne Aufrufer. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu 64.2 (N2, S-38): 4d7dec115 sperrt eine freigegebene redigierte Fassung mit unklarer Herkunft. Sie zeigt „Gesperrt bis geprüft“ und gilt erst nach „Herkunft bestätigen“ (`confirmOrigin`) wieder als verwendbar; 9ed54721c macht die Herkunftsprüfung zum Typwächter. Tests: `derivations.test.ts` (shared), `derivations.node.test.ts`, `work-context-derivations.test.ts` (SQLite). 64.2 ist damit abgehakt, alle drei Kriterien stehen auf erfüllt, das Ticket geht in die Prüfspalte. Grenzen bleiben: Ein Überblick des Nutzers bleibt „Aktuell“, wenn ein Abschnitt privat wird (Agent und Export bleiben gesperrt); `summaryMaterial` und `summarize` haben noch keinen Aufrufer. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
