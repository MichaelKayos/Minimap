# 10: Fenster-Bereich und `Disposable` (Arbeitspaket 1.2)

**What to build:** Ein `WindowScope` je Seite. Er entsteht in `web-contents-created` und endet bei `destroyed`, `render-process-gone` und `did-navigate`. Terminals, Explorer-Wächter, Vorschau und Suche hängen ihre Ressourcen daran. Die handgepflegte Aufräum-Liste im Einstieg des Hauptprozesses entfällt (Befund A6 im [Review](../../../docs/review/review.md), dort `index.ts:311-325`, Stand Commit `0b6253e`). Skizze: Abschnitt 2.4 im [Plan](../../../docs/review/spec.md). Bezug: Plan, Phase 1, Arbeitspaket 1.2.

**Blocked by:** [09](09-vertrag-und-router.md)

**Status:** ready-for-agent

- [ ] Terminals, Explorer-Wächter, Vorschau und Suche hängen ihre Ressourcen an den Fenster-Bereich; die Aufräum-Liste im Einstieg ist entfallen
- [ ] Der bestehende E2E-Lauf besteht
- [ ] Ein Unit-Test zeigt: Nach `dispose()` läuft kein Wächter und kein Timer mehr

## Comments

- „Fenster-Bereich“ ist ein Begriff für Entwickler. Er kommt mit diesem Ticket ins Glossar (Regeln für den Umbau, Abschnitt 5 des Plans).
