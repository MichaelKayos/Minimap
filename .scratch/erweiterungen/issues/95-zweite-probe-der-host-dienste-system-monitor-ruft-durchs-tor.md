# 95: Zweite Probe der Host-Dienste: system-monitor ruft durchs Tor, im Auftrag einer Anfrage und im Takt

**What to build:** Nach dem Piloten `canvas` wird `system-monitor` als zweite Erweiterung umgestellt (E218). Sie prüft, was der Pilot nicht zeigt: den Weiterruf durchs Tor mit dem Aufrufer einer Anfrage, die Arbeit ohne Aufrufer als `plugin` ohne Umgebung und den Dienst `windows` für eine fremde Seite. Erst danach starten die übrigen Tickets des Schritts 10.

**Type:** task

**Blocked by:** 57, agenten-zugriff/48, agenten-zugriff/54, sessions/95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 80, 86, 137, 161, 183, 209, 210, 217, 218, 225, 231

**Anforderungen:** A10, A26

Einträge, die dieses Ticket entfernt (4 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `system-monitor`: `terminals`, `registry`, `scopes`, `log`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md); Abschnitt 9 dort, „Die zweite Probe“. Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Die zwei eigenen Ports (`ports.processMetrics`, `ports.systemProcesses`) fallen mit 93, der Zugang `openMonitor` mit 73. „Zeigen“ meldet heute `terminal.show` und `shell.show` selbst an die Seite des Terminals (`src/main/system-monitor/monitor.ts:135-136`); mit einem `PageRef` geht das nicht mehr, darum ruft der Monitor `sessions.showTerminal` (entschieden mit E231, war Vorschlag V14 der Einordnung). Seine eigenen Ereignisse meldet er weiter über den direkten Import von `publish`; den ersetzt 92. Belege am Code: Takt in `src/main/system-monitor/monitor.ts:92-117` und `src/main/system-monitor/measure.ts:58-59` (`terminals.processTrees()`), „Zeigen“ in `monitor.ts:130-138` (`terminals.terminalToShow(id)` in Zeile 131, `registry.focusPage` in Zeile 134), „Das Messen gehört zu keiner Anfrage“ in `monitor.ts:140`. Was die Probe nicht zeigt: Sie ruft als `plugin` nur ohne Umgebung; den Takt, der eine Umgebung nennt (E217), prüft agenten-zugriff/48 (Kriterium 1), den Strom über `call` 57 (Kriterium 3). `system-monitor` wird nur von `owner` und als `plugin` gerufen; die Stufe eines Agenten im Weiterruf und die Operationen mit `callers` gleich `own-runs` prüfen die Tests am Tor in agenten-zugriff/48, die Wurzeln `worktree` und `chosen` prüfen 67 und 66. Kein bestehendes Ticket trägt die Probe: 65 und 78 stellten den Monitor zusammen mit anderen Erweiterungen um und hängen an Diensten, die erst nach der Probe gebaut werden. Vor der Probe laufen aus Schritt 10 nur 56, 63, der Pilot 57 und sessions/95.

## Abnahmekriterien

- [ ] Der Handler von „Zeigen“ (eine Anfrage des Fensters) ruft über `context.call` die Operation `sessions.showTerminal` (sessions/95) mit dem Aufrufer seiner Anfrage, also `owner` (E231: „Zeigen“ ist diese Operation, nur der Mensch). `core.terminals` und `registry.focusPage` ruft der Monitor nicht mehr, und `terminal.show` und `shell.show` meldet er nicht mehr selbst.
  - Prüfung: critical · Test: Der Aufruf kommt mit dem Aufrufer `owner` am Tor an; Test von „Zeigen“ für eine Session, eine Shell und ein Terminal, das nicht mehr offen ist · manual
- [ ] Das Messen gehört zu keiner Anfrage: Der Takt liest die Prozessbäume über die Operation `sessions.processes` als `plugin` mit der Kennung der Erweiterung und ohne Umgebung. `sessions.processes` ist profilweit und antwortet dem Besitzer und `system-monitor` für die Terminals aller Fenster (E80, E217, E225). Der Aufschlag des Tors für diesen Weiterruf liegt im Median unter 5 ms (A26).
  - Prüfung: critical · Test: Der Aufruf kommt als `plugin` ohne Umgebung am Tor an und wird beantwortet; Messung des Aufschlags über 100 Aufrufe · manual
- [ ] Die Daten von `system-monitor` nennen `sessions.processes` und `sessions.showTerminal` unter `calls`, sonst nichts. Ein Aufruf einer Operation, die dort nicht steht, wird abgewiesen, legt keine Zugriffsanfrage an und antwortet mit dem Grund (E183, E210).
  - Prüfung: critical · Test mit einer Operation außerhalb von `calls`: Grund, danach keine Zugriffsanfrage im Register · manual
- [ ] `windows` trägt, was der Monitor braucht: `shown(page)` und `environmentOf(page)` für eine fremde Seite; den Rest des Dienstes baut 65. Die Seite eines Terminals kommt als `PageRef` aus `sessions.processes`, nicht als Objekt von Electron.
  - Prüfung: standard · Typtest; Test mit zwei Fenstern und zwei Umgebungen · manual
- [ ] Der Monitor bekommt `log` als Dienst und seinen Bereich aus dem Kontext ohne Anfrage: Der Takt endet, wenn die Erweiterung abgeschaltet wird oder die App endet; der Wächter einer Seite endet mit ihr, wie heute.
  - Prüfung: standard · Test: Erweiterung abschalten, kein Takt läuft weiter; Test: Seite schließen, ihr Wächter endet · manual
- [ ] Die vier Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste · manual
- [ ] Die Probe „Entfernen“ läuft für `system-monitor`, und das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · Probe „Entfernen“ für `system-monitor`; betroffene E2E-Journeys · manual
- [ ] Was die Probe am Mechanismus ändert (Signatur von `call`, Gründe, Kontext ohne Anfrage, `PageRef`), steht unter `## Comments`. Die Einordnung und die Kriterien der übrigen Tickets des Schritts 10 sind danach berichtigt, bevor eines von ihnen startet (E218).
  - Prüfung: review · Kommentar im Ticket; Diff der Einordnung und der betroffenen Tickets · manual

## Comments
