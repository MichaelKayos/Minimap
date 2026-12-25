# 78: Läufe des mitgelieferten Agenten gehen durch Harness und Session-Kern

**What to build:** Jeder Gedanke des mitgelieferten Agenten läuft über den Harness, und sein Chat ist ein Eintrag im Session-Register mit seiner Kennung.

**Type:** task

**Blocked by:** 71, 77, agent-harness/11, agenten-zugriff/39, agenten-zugriff/42

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 27, 28, 31, 41, 145, 266

**Anforderungen:** A16, A17, A22, A26

Ticket 71 baut den Agenten mit eigener Laufzeit (`tick`, Journal, Ausführer) und entstand vor E27; dieses Ticket hängt ihn an Harness und Register.

## Abnahmekriterien

- [ ] Ein Gedanke startet über `sessions.send` in der Session des Chats; im Chat läuft höchstens ein Gedanke, eine neue Nachricht wird vorgemerkt (E41).
  - Prüfung: standard · Test mit dem Fake-Anbieter · manual
- [ ] Der Agent liest Zustand über `catalog.list`, Operationen und abonnierte Ereignisse, nie an Tor und Katalog vorbei (A22).
  - Prüfung: critical · Grenztest: `src/main/agents/` importiert keinen Fachdienst direkt · manual
- [ ] Acht Agenten in Ruhe brauchen zusammen unter 1 % CPU (A26).
  - Prüfung: review · Messung über 60 s, Wert im Kommentar des Tickets · manual
- [ ] Ohne Big-Brain antwortet der Agent ohne Modellaufruf; kein Lauf entsteht im Harness.
  - Prüfung: standard · Test: kein Eintrag eines Laufs · manual
- [ ] Der Gedanke liest nur (E266). Das Token eines Gedankens hat einen Halt an Ordner und Ende, aber keinen Lauf: Ein Aufruf gilt nur aus der Umgebung des Gedankens, also aus dem Projektordner, sonst `outside-scope`; endet der Gedanke, bricht ein laufender Aufruf mit `access-revoked` ab. `interactions.*` bleibt ihm verschlossen (`no-access`), auch beim Start über `sessions.send`. Die Ausnahme in `docs/architecture.md` entfällt.
  - Prüfung: critical · Test mit dem Token eines Gedankens: Aufruf aus einem fremden Ordner, aus einem Worktree und ohne Ordner, je `outside-scope`; Ende während eines wartenden Aufrufs; Aufruf einer Operation `interactions.*` · manual

## Comments

25.12.2026 · Das Kriterium zum Halt des Tokens stammt aus der Gegenprüfung nach dem Merge von #351; Luis hat es mit E266 angenommen. Heute vergibt `src/main/app/minimap-agents-parts.ts` das Token ohne `provider`, also ohne Lauf, und `createSessionTokens` legt einen Halt nur mit Lauf oder für ein dauerhaftes Token an. Was schon greift: Das Token ist an Agent, Session und Umgebung gebunden, `runThought` beendet es in jedem Fall mit dem Gedanken (danach `access-revoked`), und schließt der Server des Gedankens seine Verbindung, bricht die Tür dessen Aufrufe ab. Der Gedanke hat außer `mcp__minimap__*` nur `Read`, `Glob` und `Grep`, also keine Shell für die CLI. Was fehlt: der Vergleich des Ordners und der Abbruch durch das Ende des Tokens selbst. `createTokenHold` nimmt den Ordner heute aus dem Lauf; ein Halt ohne Lauf braucht dort einen eigenen Weg.

25.12.2026 · „Samt ihren Worktrees“ aus dem Kriterium gestrichen (Befund ANTWORT-1): E266 sagt, das Token gilt nur im Projektordner.
