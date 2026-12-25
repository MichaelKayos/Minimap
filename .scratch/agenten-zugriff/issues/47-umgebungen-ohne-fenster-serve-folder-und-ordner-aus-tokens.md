# 47: Umgebungen ohne Fenster: `serve --folder` und Ordner aus Tokens

**What to build:** Ein Kern ohne Fenster bedient die Ordner, die `minimap serve --folder` nennt, und die, für die ein gültiges Client-Token vorliegt, sobald ein Aufruf sie nennt.

**Type:** task

**Blocked by:** 32, 35, 25

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 80

**Anforderungen:** A1, A4

Stand nach Pull Request #351 (agenten-zugriff/25): `placesOf` nimmt schon die Seiten offener Fenster (`registry.environmentPages()`), die zuletzt geöffneten Umgebungen (`opener.recentEnvironments()`) und je Umgebung ihre Worktrees; verdrahtet in `src/main/app/phases/base.ts`. Offen ist ohne Fenster nur noch ein Ordner, der nie in einem Fenster offen war. Den Vergleich in kanonischer Form (Verweise aufgelöst, unter macOS etwa `/tmp`) macht `environmentOfRun` nur für `places.open`. Die Umgebung eines Aufrufers kommt aus seinem Token (`src/main/agent-api/callers.ts`); `--folder` eines Aufrufs ändert sie nicht (`src/shared/agent-api/door-frames.ts`).

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] `minimap serve --folder <Ordner>` (mehrfach möglich) öffnet diese Umgebungen ohne Fenster; `core.status` nennt sie.
  - Prüfung: standard · E2E gegen ein eigenes Profil mit zwei Ordnern · manual
- [ ] Ein Aufruf mit gültigem Client-Token für einen noch nicht offenen Ordner öffnet dessen Umgebung. Ohne gültiges Token öffnet der Kern keinen Ordner.
  - Prüfung: critical · Test: Aufruf mit falschem Token, danach ist keine Umgebung offen · manual
- [ ] Ohne offene Umgebung antworten nur die Operationen für das ganze Profil; alle anderen mit einem geschlossenen Grund.
  - Prüfung: standard · Test gegen `core.status` und eine Operation eines Ordners · manual
- [ ] Die Ordner aus `serve --folder` und aus Client-Tokens sind eine weitere Quelle in `placesOf` (`src/main/agent-api/environment-of.ts`): Eine Session, die der Kern dort startet, bekommt ihr Token je Session, auch wenn kein Fenster offen ist und der Ordner nicht unter den zuletzt geöffneten steht. Sie zählen dabei wie die Umgebungen offener Fenster (`open`), damit der Vergleich in kanonischer Form auch für sie gilt.
  - Prüfung: review · Test mit einem Ordner, der nie in einem Fenster offen war und über einen Verweis erreicht wird: Das Token wird ausgestellt und vom Tor angenommen · manual

## Comments
