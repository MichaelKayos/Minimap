# 132: Regel: Jeder Eintrag des Fenstervertrags steht im Katalog oder in einer geschlossenen Liste

**What to build:** Eine Liste im Code nennt jeden aufrufbaren Eintrag des Fenstervertrags, der keine Operation des Katalogs ist, mit seiner Klasse; ein Regeltest lässt jeden Eintrag scheitern, der weder im Katalog noch in der Liste steht.

**Type:** task

**Blocked by:** 127, 131, design-studio/39, design-studio/40, erweiterungen/55, mcp-server/17, systemmonitor/14, app-whiteboards/09, whiteboards/13, releases/15, azure-devops/18, workflow-board/68, workflow-board/87, workflow-board/91, git/21, dateien/94, agent-inbox/65, kosten/25, always-on-agents/34, sessions/91, native-agent-sessions/112, agents-actors-and-personas/78

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 116, 122, 128, 129

**Anforderungen:** A2

Das Kriterium stand im ersten Schnitt am Ticket „App, Fenster, Layout und Browser lesend im Katalog“. Der Test kann erst bestehen, wenn jeder Bereich seine Einträge eingeordnet hat; die Blocker nennen die letzte Gruppe je Bereich.

## Abnahmekriterien

- [ ] Die Liste nennt je Eintrag die Klasse: fensterprivat mit einer Art aus der geschlossenen Liste von A2 (Menü, Dialog, Fokus, Zwischenablage, Layout und Zustand von Fenstern, Slots und Tabs, Ziehen und Ablegen, Flächen des Browsers, Bildschirm und Byte-Ströme des Terminals, „im System öffnen“ und „im Dateimanager zeigen“, Entwürfe und Ansichtsgedächtnis) oder Transport (E128).
  - Prüfung: standard · Typtest: Eine Art außerhalb der Liste lässt der Typ nicht zu · manual
- [ ] Steht ein Eintrag des Fenstervertrags weder im Katalog noch in der Liste, scheitert ein Test und nennt die Kennung; ebenso, wenn ein Eintrag in beiden steht.
  - Prüfung: standard · Regeltest unter `tests/lint/` mit einem guten und einem schlechten Fall · manual
- [ ] Einträge, die erst Schritt 10 umhängt, stehen in einer benannten Liste mit dem Ticket, das sie auflöst: die zehn `extensionApi.*`-Einträge (erweiterungen/62) und `extensionApi.loadData`, `saveData`, `log` und `extensionEvents.publish` (erweiterungen/75). Ein Eintrag dieser Liste ohne Ticket lässt den Test scheitern.
  - Prüfung: standard · Regeltest mit einem Eintrag ohne Verweis · manual
- [ ] Die Liste deckt sich mit den Tabellen unter `.scratch/architecture/research/einordnung/`: Jeder dort als fensterprivat oder Protokoll geführte Eintrag steht in ihr. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: review · Vergleich je Bereich im Kommentar des Tickets · manual
- [ ] Einträge, die nach den Entscheidungen entfallen (etwa `interviews.cancel` und `ideation.start`), stehen nicht mehr im Vertrag; die Liste kennt keine Klasse „entfällt“.
  - Prüfung: standard · Regeltest; Suche im Vertrag · manual
- [ ] `docs/architecture.md` nennt die Regel in der Tabelle „welches Werkzeug prüft welche Regel“.
  - Prüfung: standard · Zeile in der Tabelle · manual

## Comments

- 2026-12-25 (Abgleich mit `main`, #79, ABGLEICH79-2): 21 neue aufrufbare Einträge im Fenstervertrag haben noch keine Einordnung und kein Ticket: aus `src/shared/contract/whiteboard-library.ts` die Anfragen `library`, `read`, `save`, `create`, `preview-from-template`, `create-from-template`, `create-group`, `update-group`, `dissolve-group`, `set-board-group`, `set-view`, `set-archived`, `transfer-preview`, `transfer`, `preview-template`, `save-template`, `rename-template` und `remove-template` und die Nachrichten `show` und `watch-files`, dazu `whiteboards.list-project`. Vor dem Bau dieses Tickets braucht jeder eine Einordnung (Art-Director).
- 2026-12-25 (Art-Director, zu ABGLEICH79-2): Die Einordnung der Whiteboard-Bibliothek steht ([c-whiteboards.md](../../architecture/research/einordnung/c-whiteboards.md)); die Einträge bauen [whiteboards/12](../../whiteboards/issues/12-bibliothek-lesen-und-beobachten.md) und [whiteboards/13](../../whiteboards/issues/13-bibliothek-schreiben.md).
- 2026-12-25 (PLAN79-13): agents-actors-and-personas/78 stand nur in der Tabelle des Plans als Blocker; jetzt steht es auch hier.
- 2026-12-25 (Einordnung von #284): Sechs neue aufrufbare Einträge aus `src/shared/contract/releases.ts`; keiner ist fensterprivat, `releases.unwatch` wird das Abmelden eines Stroms. Eingeordnet in [c-releases.md](../../architecture/research/einordnung/c-releases.md), gebaut in [releases/14](../../releases/issues/14-releases-lesen-im-katalog.md) und [15](../../releases/issues/15-releases-schreiben-im-katalog.md); 15 ist neuer Blocker.
- 2026-12-25 (Einordnung von #336): 16 neue aufrufbare Einträge: 13 aus `src/shared/contract/azure-devops.ts`, dazu `pull-requests.sync`, `fetch-commits` und `cancel`. Fensterprivat sind `azure-devops.choose-team` (Ansichtsgedächtnis) und `azure-devops.answer-overwrite` (Dialog); `azure-devops.unwatch` wird das Abmelden eines Stroms, `pull-requests.cancel` das Abbrechen eines Aufrufs. Eingeordnet in [c-azure-devops.md](../../architecture/research/einordnung/c-azure-devops.md), gebaut in azure-devops/17 und 18, git/14 und git/20; azure-devops/18 ist neuer Blocker, git/14 und git/20 hängen schon über git/21 davor.
