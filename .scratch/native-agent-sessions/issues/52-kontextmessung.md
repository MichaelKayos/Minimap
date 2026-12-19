---
stage: build
---

# 52: M15 · Kontextmessung und Schwellen im Chat anzeigen

**What to build:** Das Kontext-Popover auch ohne angelegten Arbeitsstand nutzbar machen.

**Type:** task

**Blocked by:** 46

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Gemeldet, geschätzt, zuletzt bekannt und unbekannt mit Herkunft zeigen. Verbrauch, freie Kapazität und Prozent nur bei passenden Daten desselben Modells berechnen.
- [x] Bei Modellwechsel alte Anzeige entwerten, nach Wiederanbindung letzten Wert kennzeichnen. Fehlende Messung bleibt unbekannt.
- [ ] Anweisungen, Skills, Dateien und Gespräch unterscheiden. Entfernen ändert nur den ungesendeten Entwurf. Keine Aussage über Abrechnung aus der Belegung ableiten.
- [ ] Hinweise bei 70, 85 und 95 Prozent sowie geänderte Grenzen testen. Kein automatischer Auftrag, keine Sperre anhand einer Schätzung. Tastatur und schmales Feld bei beiden Kernanbietern prüfen.

## Comments

Welle 1 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D40, D41](../specs/m15-entscheidungen.md) · Dachkriterien 37.02, 37.03, 37.04

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

Welle 0 · Die [Messwege](../research/m15/46-anbieter.md) liefern bei Claude direkte und abgeleitete Werte. Die Herkunft bis zur Anzeige erhalten. Nach Verdichtung ist eine leere Messung unbekannt.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 1 (ca24a69b8, 451e2186b), Prüfung am Ende. Kein Anbieter liefert heute eine Aufteilung nach Anweisungen, Skills, Dateien und Gespräch; sie steht als „Unbekannt“. Schmales Eingabefeld und echter Anbieterbetrieb nur per Live-Prüfung oder E2E belegbar. Ein älterer Build liest die neue Messform als beschädigt.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Schätzung ohne Prozent und ohne freie Kapazität, jede Messung mit Zeitpunkt `measuredAt`, S-47/S-49; `native-context-usage.test.ts`, `NativeOptions.test.ts`). Offen: 52.3, kein Anbieter liefert eine Aufteilung nach Anweisungen, Skills, Dateien und Gespräch, alle vier stehen als „Unbekannt“; Spec-Klärung S-48 (Hinweis Übermittlung/Belegung/Abrechnung gegen „keine Erklärtexte“). 52.4, schmales Feld und beide echten Kernanbieter nur live. Grenze: ein älterer Build liest die neue Messform als beschädigt. Von Hand: Kontext-Popover bei 390 px mit Tastatur, Codex und Claude Code mit und ohne Messwert. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
