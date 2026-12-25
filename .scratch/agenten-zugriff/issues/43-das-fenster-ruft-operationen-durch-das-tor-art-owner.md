# 43: Das Fenster ruft Operationen durch das Tor (Art `owner`)

**What to build:** `Caller` bekommt die Art `owner` für die Verbindung eines Fensters; eine Route des Fensters ruft eine Operation des Katalogs, und das Tor behandelt den Aufruf wie jeden anderen, nur ohne Prüfung im Register der Zugriffe.

**Type:** task

**Blocked by:** 24, 25, 26, 38

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 84, 86, 107, 145, 268

**Anforderungen:** A3, A11, A26

Stand nach Pull Request #351: `src/shared/agent-api/caller.ts` kennt `minimap-agent` (mit `run?: CallerRun` für einen Lauf, den Minimap führt) und `external`, je mit einer Umgebung; `holderOf` und `AccessHolder` dort kennen nur Agent und Client. Das Tor bekommt den Aufrufer als `RecognizedCaller`, bei einem Token je Session mit dessen Halt (`src/main/agent-api/token-hold.ts`); `owner` hat kein Token und keinen Halt. Das Register fragt `src/main/agent-api/gate.ts` an drei Stellen (`access.check`), und `open` dort lässt Operationen nur für eigene Läufe allein für einen `minimap-agent` mit Lauf zu. Geteilte Dateien: `gate.ts` mit 38 (läuft vorher) und 44 (läuft danach); `caller.ts` ändern danach auch 48 und 49.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Nur der IPC-Weg eines Fensters erzeugt einen Aufrufer der Art `owner`, gebunden an die Umgebung des Fensters. Über Tür, CLI oder MCP kann kein Aufrufer `owner` sein. `owner` hat keinen Halter im Register (`AccessHolder` kennt nur Agent und Client): Das Tor fragt das Register für ihn nicht, und für ihn entsteht nie eine Anfrage.
  - Prüfung: critical · Test: ein Aufruf über die Tür mit jedem denkbaren Token ergibt nie `owner`; Test: Aufruf als `owner`, das Register wird nicht gefragt · manual
- [ ] Das Fenster ruft eine bestehende Operation (etwa `view.show`) über einen Eintrag seines Vertrags, der auf den Katalog zeigt; der Handler ist derselbe wie für die CLI.
  - Prüfung: standard · Test: ein Handler, zwei Wege, gleiche Antwort · manual
- [ ] Der Renderer-Teil einer Erweiterung, der der Nutzer vertraut hat, gilt als `owner` (E86); der einer nicht vertrauten erreicht den Eintrag nicht.
  - Prüfung: review · Test mit einer vertrauten und einer nicht vertrauten Erweiterung · manual
- [ ] Der Aufschlag des Tors liegt im Median bei höchstens 5 ms je Aufruf (A26).
  - Prüfung: review · Messung im Test, Wert im Kommentar des Tickets · manual
- [ ] Eine Operation mit `callers: 'own-runs'` (nach Pull Request #351 die 13 `interactions.*`) ruft `owner` nicht: Das Tor antwortet `no-access`, und `gate.available` nennt sie ihm nicht (E145).
  - Prüfung: critical · Test: `owner` ruft `interactions.create` und fragt die Liste · manual
- [ ] Das Fenster abonniert einen Strom des Katalogs über dasselbe Tor (`gate.subscribe`, 38) und bekommt Momentaufnahme und Änderungen in Folge; endet die Verbindung des Fensters, endet das Abonnement, und der Kern hält keinen Abonnenten mehr.
  - Prüfung: standard · Test mit einem Strom aus `tests/fakes/`: Zahl der Abonnenten ist nach dem Schließen und nach dem Neuladen des Fensters 0 · manual
- [ ] Ruft `owner` eine der acht Operationen, mit denen ein Agent dem Menschen etwas vorschlägt oder zeigt (`open.view`, `open.file`, `open.session`, `open.ticket`, `go.back`, `view.highlight`, `autopilots.propose`, `autopilots.withdraw`), weist das Tor den Aufruf mit einem geschlossenen Grund ab, bevor ein Handler läuft; es entsteht weder Vorschlag noch Rückfrage (E268). `autopilots.list` bleibt für `owner` offen. Die Liste ist geschlossen: Eine neue Operation kommt nur mit einer Entscheidung dazu.
  - Prüfung: critical · Test je Operation: `owner` bekommt den Grund, der Handler läuft nicht; Test: `autopilots.list` antwortet `owner`; Test: Ein Agent mit der nötigen Stufe ruft die acht wie vorher; Test, der die Liste festhält · manual

## Comments

- 2026-12-25 (Entscheidung des Art-Directors): Zum Umfang gehört auch der Weg eines Stroms über das Fenster (38, „What to build“): Es abonniert über dasselbe Tor (`gate.subscribe`), und mit der Verbindung des Fensters endet das Abonnement.
- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-5): E268 stand im Plan, aber nicht hier. Das letzte Kriterium trägt es nach; die übrigen bleiben unverändert.
- 2026-12-25 (E278): Ist [65](65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md) schon gebaut, lässt dieses Ticket `owner` durch die Regel zu Minimaps Datenordner; sonst tut es 65.
