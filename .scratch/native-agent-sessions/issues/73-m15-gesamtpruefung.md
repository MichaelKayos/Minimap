---
stage: build
---

# 73: M15 · Gesamtstand unabhängig abnehmen

**What to build:** Den kombinierten Stand gegen alle zehn Nutzerwege und die beschlossenen Fehlerfälle prüfen.

**Type:** review

**Blocked by:** 37, 38, 39

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Unabhängige Person oder frischer Reviewer legt Sollfälle vor Codelektüre fest. Commit, Plattform, Anbieter, Rechte, Soll, Ist und Beleg pro Fall festhalten.
- [ ] Zwei Fenster, zwei Agenten, Worktree- und Kontowechsel, Offlinebetrieb, konkurrierender Export, Fehler beim Speichern, Widerruf und Löschen unter Last nachstellen.
- [ ] Auf allen unterstützten Plattformen prüfen oder fehlende Belege einzeln melden. Zehn und hundert Wechsel zwischen Arbeitsstand, Git, Studio und Terminal gegen die Ausgangsmessung vergleichen.
- [ ] Vor Freigabe lokale Funktionen, je Anbieter belegte Fähigkeiten und verbleibende Risiken getrennt bewerten. Offene Blocker und unbestätigte Pflichtwege verhindern eine positive Gesamtempfehlung.

- [ ] D49–D54 · Durchgängige Gegenprobe von Worktree-Vorschau über Session und Review bis zum Rückweg mit Projekt- und Breitenwechsel. Pausierte und laufende Serie getrennt prüfen. Tatsächliche Verwendung je Fassung gegen den Empfänger und das Ergebnis der Übergabe abgleichen.

## Comments

Welle 5 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D01, D06, D23, D25, D28, D41, D44, D45](../specs/m15-entscheidungen.md)

Prüfbericht mit unverändertem Prüfstand und offenen Befunden verlinken. Korrekturen und erneute Prüfung getrennt halten.

17.12.2026 · Im Umsetzungslauf `feature/m15-arbeitsstaende` zurückgestellt: braucht den Prüffluss aus PR #68, der noch offen ist. [Lauf](../specs/m15-lauf.md).

18.12.2026 · Nicht mehr zurückgestellt: PR #68 ist in `main` (6b987b634), `main` ist in `feature/m15-arbeitsstaende` gemergt. Freigegeben im Lauf.

18.12.2026 · Gesamtprüfung: [Sollfälle 73](../specs/m15-pruefung-73-sollfaelle.md) vor Codelektüre bei 438737fe3, [Ergebnis S-01–S-80](../specs/m15-pruefung-ergebnis.md) bei a6367e17d (Windows 11 x64, keine echten Anbieter, nur gelesen): 32 erfüllt, 42 teilweise, 2 nicht erfüllt (S-21, S-61), 4 nur E/L/A/P. Dazu Spec-Review aller Kriterien. Nacharbeit in sechs Runden: 1266df31d, 4d4f7c3ab, 9b19bf99f, 7edf7e853, ebbf10905, 3f24f64d6. Behoben (Test im Diff, nicht unabhängig nachgeprüft): beide „nicht erfüllt“ (S-21, S-61) und alle P0-Ränge der Fallprüfung (S-11/S-16/S-17, S-21, S-33/S-80). Abweichung: S-40 galt mit dem Lesbarkeitshinweis als erfüllt; der Orchestrator hat den Hinweis entfernt (85ef28482, keine Erklärtexte), in Spannung zu D29; der Nutzer entscheidet. Offen: S-28/S-75, S-30, S-41, S-53 (manuelle Entscheidung), S-60, Spec-Klärung S-38/S-39/S-48; Testlücken aus der Fallprüfung (etwa S-07, S-08, S-09, S-13, S-15, S-20, S-31, S-58, S-64, S-66, S-70–S-72) wurden nicht als behoben gemeldet. 73.2, nichts davon unter Last nachgestellt. 73.3, kein Beleg für macOS und Linux, die zwölf A-Fälle (S-35, S-47, S-51–S-55, S-64, S-65, S-67, S-71, S-80) ohne echten Anbieter, keine Ausgangsmessung für 10 und 100 Wechsel (S-73). 73.4, eine getrennte Gesamtempfehlung nach lokalen Funktionen, Anbietern und Plattformen liegt nicht vor; offene Blocker verhindern sie. 73.5, D49–D54 als durchgängige Gegenprobe nur E2E/live. Von Hand: S-73, S-74 je Plattform, A-Fälle mit Codex und Claude Code. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
