# 01: PR-Abläufe im Clickdummy abnehmen

**What to build:** Erproben, wie leicht der Wechsel zwischen Überblick, Review und Merge fällt.

**Type:** prototype

**Status:** needs-triage

## Abnahmekriterien

- [ ] Im [Clickdummy](../prototype/pr-fluss/clickdummy.html) A, B und C mit den Pfeiltasten vergleichen und die bevorzugte Ansicht mit Begründung festhalten.
- [ ] Ein Feature mit Worktree und Draft anlegen, den Fehler beim Speichern simulieren und ohne Duplikat erneut versuchen.
- [ ] Den Stapel aufklappen, einen Diff kommentieren, Agenten-Feedback bearbeiten und als Mensch freigeben.
- [ ] Checks abschließen, Squash bestätigen, aufräumen und den Verlauf wiederfinden. GitHub-Verknüpfung herstellen und trennen.
- [ ] Abweichungen und offene Bedienfragen vor der Umsetzung im Kommentar festhalten.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-15 · [Impeccable-Review und Nachprüfung](../research/pr-fluss/review.md). A bleibt auf Nutzerwunsch der Einstieg. B zeigt nach dem Ausfiltern des aktiven PRs den ersten Treffer oder leert die Detailfläche. Der Browserdurchlauf ist dokumentiert. Die visuelle Abnahme steht aus.

2026-12-15 · [Review und Redesign des Prüfablaufs](../research/pr-fluss/pruefablauf.md). Bei „Geführt prüfen“ am CSV-Beispiel testen, ob die Abweichung ohne Codelektüre erkennbar ist. Einen anderen Schritt aufklappen, zur Korrektur zurückkehren, erneut prüfen und freigeben. Vor dem Bestätigen des Merges muss erkennbar sein, dass der Zielbranch noch unverändert ist.
