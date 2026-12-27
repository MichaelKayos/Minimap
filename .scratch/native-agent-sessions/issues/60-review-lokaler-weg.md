---
stage: build
---

# 60: M15 · Lokale Bearbeitung und Übergabe unabhängig prüfen

**What to build:** Den ersten vollständigen Nutzerweg an einem festen Commit durch einen unabhängigen Reviewer abnehmen lassen.

**Type:** review

**Blocked by:** 52, 56, 59

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] D46 mit einem alten gespeicherten Worktree-Einstieg und mit leerem Profil prüfen. Navigation, Verknüpfung, Sessionstart und frühere Worktree-Aktionen einschließlich gesperrter Fälle gegen den bisherigen Funktionsumfang abgleichen.

- [x] Vor Codelektüre Sollfälle aus den Wegen 01–03 und 05–07 festhalten. Zwei Fenster, getrennte Konten, fehlende Anbieterwerte und Neustart abdecken.
- [ ] Verzögerte Speicherung, Fehler beim Schließen, konkurrierende Beiträge, Rollenwechsel und Widerruf vor Versand mit tatsächlichen Ergebnissen belegen.
- [ ] Pro Befund Schwere, Reproduktion, verantwortliches Ticket und Nachprüfung dokumentieren. Ohne positiven Prüfentscheid bleibt Welle 3 gesperrt.

- [ ] D50, D51 und D54 · Ungesendeten Entwurf in A vorbereiten, nach B und zurück wechseln, Auftrag in einer anderen Arbeitskopie prüfen. Nach Entfernen des Anhangs darf weder ein falscher Empfänger noch eine fiktiv verwendete Version erscheinen.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D01, D04, D06, D07, D19, D22, D23, D42, D43](../specs/m15-entscheidungen.md)

Prüfbericht mit unverändertem Prüfstand und offenen Befunden verlinken. Korrekturen und erneute Prüfung getrennt halten.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gesamtprüfung: zusammen mit 73 (Nutzerentscheid 18.12.2026, kein Zwischenreview). Unabhängig, nicht umsetzend: [Sollfälle 60](../specs/m15-pruefung-60-sollfaelle.md) vor Codelektüre, Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) bei a6367e17d (nur gelesen, kein Testlauf) und Spec-Review über alle Kriterien (718bbb74e..438737fe3; 117 Kriterien: 69 erfüllt, 47 teilweise, 1 nicht erfüllt; kein P0, 18 P1). Befunde mit Rang, Weg und Ticket stehen in beiden Berichten. Behoben (Test im Diff, nicht unabhängig nachgeprüft): S-11/S-16/S-17 (7edf7e853), S-21 (7edf7e853), S-33/S-80 (7edf7e853), S-12 (7edf7e853), S-03, S-61, S-62, S-69 (9b19bf99f), S-05, S-32, S-37, S-47/S-49, S-56/S-63, S-79 (4d4f7c3ab), S-53 nur das Wort. Offen: 60.1, D46 mit altem Worktree-Einstieg und leerem Profil nur E2E. 60.3, die Fallprüfung hat ihre Ist-Werte nur am Code gelesen; das Spec-Review hat Teile der Tests ausgeführt (grün), aber keine E2E. Fensterschluss und Rollenwechsel vor Versand sind ohne echten Ablauf belegt. 60.4, die Nachprüfung der Korrekturen durch einen unabhängigen Prüfer steht aus (die Sperre vor Welle 3 entfiel auf Nutzerentscheid). 60.5, S-28 (rechte Ansicht je Projekt) und S-30 („Früher zugeordnet“) offen. Von Hand: S-28, S-30 und die E2E-Teile der Wege 01–03. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
