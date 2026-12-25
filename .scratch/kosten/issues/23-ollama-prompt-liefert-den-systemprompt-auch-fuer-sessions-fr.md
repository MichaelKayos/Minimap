# 23: `ollama.prompt` liefert den Systemprompt auch für Sessions fremder Umgebungen

**What to build:** Die Route `ollama.prompt` gibt den Systemprompt des letzten Laufs nur zurück, wenn die Session zur Umgebung des rufenden Fensters gehört; heute liefert sie ihn für jede bekannte Kennung, auch aus einem anderen Ordner.

**Type:** bug

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 119

**Anforderungen:** A11

Befund H3 der [Tabelle](../../architecture/research/einordnung/b-anbieter-kosten.md). Gelesen: die Route `src/main/ipc/routes/ollama.ts` (Zeile 20: `probe?.prompt?.(sessionId) ?? null`, ohne Absender und ohne Register der Fenster), der Port `OllamaProbe.prompt` in `src/main/ports/ollama-api.ts`, die Kette dahinter (`src/main/adapters/ollama/provider.ts` Zeile 131, `sessions.ts` Zeile 99: `conversations.get(sessionId)?.prompt()` über alle offenen Ollama-Sessions des Prozesses, ohne Umgebung), `src/main/adapters/ollama/prompt.ts` (der Prompt enthält den Arbeitsordner und `AGENTS.md` dieses Ordners), `find` in `src/main/sessions/native-sessions.ts` (vergleicht `entry.environment` mit der Umgebung, so prüfen die Routen in `native.ts`), `src/main/ipc/routes/provider-routes-parts.ts` (die Route bekommt nur `parts.ollama`), der bestehende Test und der Aufrufer `src/renderer/src/components/sessions/NativeSystemPrompt.vue`. Nicht gelesen: `src/main/adapters/ollama/conversation.ts` über den Getter hinaus, der Zusammenbau, der der Route das Register der nativen Sessions reichen müsste, und ob es einen Komponententest zu `NativeSystemPrompt.vue` gibt. Die Operation im Katalog baut 21.

## Abnahmekriterien

- [ ] Nennt ein Fenster die Kennung einer Ollama-Session aus einer anderen Umgebung, antwortet `ollama.prompt` mit `null`, wie für eine Session ohne Lauf. Der Vertrag bleibt `nullable(string)`; ein neuer Grund kommt nicht dazu.
  - Prüfung: critical · Unit-Test der Route mit zwei Umgebungen in `tests/unit/main/ipc/routes/ollama.test.ts` · manual
- [ ] Für eine Session der eigenen Umgebung liefert die Route den Prompt wie bisher, auch wenn die Session in einem Worktree der Umgebung arbeitet (`cwd` ungleich Umgebung).
  - Prüfung: standard · Unit-Test mit einer Session, deren `cwd` ein Worktree ist · manual
- [ ] Hat das Fenster keine Umgebung (es schließt gerade), antwortet die Route mit `null`.
  - Prüfung: standard · Unit-Test mit einem Fenster ohne Umgebung · manual
- [ ] Ohne Probe im Zusammenbau und für eine Session ohne Lauf bleibt die Antwort `null`.
  - Prüfung: standard · Die bestehenden Tests der Route laufen · manual

## Comments
