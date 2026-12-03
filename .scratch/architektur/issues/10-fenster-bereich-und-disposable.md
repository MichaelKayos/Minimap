# 10: Fenster-Bereich und `Disposable` (Arbeitspaket 1.2)

**What to build:** Ein `WindowScope` je Seite. Er entsteht in `web-contents-created` und endet bei `destroyed`, `render-process-gone` und `did-navigate`. Terminals, Explorer-Wächter, Vorschau und Suche hängen ihre Ressourcen daran. Die handgepflegte Aufräum-Liste im Einstieg des Hauptprozesses entfällt (Befund A6 im [Review](../../../docs/review/review.md), dort `index.ts:311-325`, Stand Commit `0b6253e`). Skizze: Abschnitt 2.4 im [Plan](../../../docs/review/spec.md). Bezug: Plan, Phase 1, Arbeitspaket 1.2.

**Blocked by:** [09](09-vertrag-und-router.md)

**Status:** ready-for-agent

- [x] Terminals, Explorer-Wächter, Vorschau und Suche hängen ihre Ressourcen an den Fenster-Bereich; die Aufräum-Liste im Einstieg ist entfallen
- [ ] Der bestehende E2E-Lauf besteht
- [x] Ein Unit-Test zeigt: Nach `dispose()` läuft kein Wächter und kein Timer mehr

## Comments

- „Fenster-Bereich“ ist ein Begriff für Entwickler. Er kommt mit diesem Ticket ins Glossar (Regeln für den Umbau, Abschnitt 5 des Plans).
- **Umgesetzt:** `main/ipc/window-scope.ts` mit `Disposable`, `WindowScope` (`own`, `disown`, `dispose`: das Jüngste zuerst, Fehler ins Protokoll, danach Erhaltenes endet sofort), `WindowPart` (höchstens ein Zustand je Bereich), `scopeOf`, `endScopeOf` und `trackWindowScopes`. Explorer (`ExplorerOfWindow`), Vorschau (`PreviewsOfWindow`) und Suche (`SearchOfWindow`) halten ihren Zustand als `WindowPart`; `closeExplorerOf` und `closePreviewOf` sind entfallen. Terminals, Reservierungen neuer Sessions und das Fortsetzen behalten ihre Tabellen je Session und melden beim ersten Eintrag eines Fensters dessen Freigabe am Bereich an; `detachTerminalsOf` und `releaseResumesOf` sind nicht mehr exportiert. Im Einstieg steht statt der Aufräum-Liste nur `trackWindowScopes(app, logError)`. „Fenster-Bereich“ steht im Glossar unter „Für Entwickler“.
- **Abweichungen:** `id`, `environment` und `publish` aus der Skizze im Plan fehlen noch; sie kommen mit 1.3, wenn die Kanäle eines Fensters über den Vertrag laufen. Eine Seite, die beim Anhängen schon zerstört ist, trennt ihr Terminal jetzt sofort; vorher blieb es hängen, bis die App endete. Die Reihenfolge beim Aufräumen ist jetzt die umgekehrte Reihenfolge der Anmeldung statt der festen Liste.
- **Geprüft:** `window-scope.test.ts` (10 Fälle); `terminals.test.ts`: Nach dem Ende des Bereichs ist das Terminal getrennt und `kill` gerufen (ohne die Anmeldung rot); `preview-watch.test.ts`: Nach dem Ende des Bereichs kommt bei einer Änderung keine Meldung mehr, auch nach mehr als einem Prüfabstand. `npm run typecheck`, `npm run lint` grün; `npm test` 453 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, rot schon vor diesem Branch). Darum bleibt das zweite Kriterium offen und der Status unverändert. Unter macOS nicht geprüft.
