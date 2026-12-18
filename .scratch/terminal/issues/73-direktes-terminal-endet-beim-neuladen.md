---
stage: verify
---
# 73: Bug: Direktes Terminal endet beim Neuladen des Fensters

**What to build:** Lädt ein Fenster neu (oder stürzt seine Seite ab), beendet `detachWindow` jedes angehängte Terminal außer Shells; bei einem direkten Terminal (Codex, Gemini) ist die PTY der Agent selbst, der laufende Lauf endet vermutlich.

**Type:** bug

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Was passiert

Lädt ein Fenster neu (oder stürzt seine Seite ab), beendet `detachWindow` jedes angehängte Terminal außer Shells; bei einem direkten Terminal (Codex, Gemini) ist die PTY der Agent selbst, der laufende Lauf endet vermutlich.

## Was passieren sollte

Das direkte Terminal wird gehalten wie eine Shell (Frist `RECONNECT_WITHIN_MS`) und hängt sich an die neue Seite; der Agent läuft weiter.

## Schritte zum Nachstellen

1. Eine Session mit Codex oder Gemini direkt starten und einen längeren Auftrag geben.
2. Das Fenster neu laden (Strg+R im Entwicklungsbuild).
3. Beobachten, ob der Prozess des Agenten noch läuft.

## Abnahmekriterien

- [x] Ein Test stellt den Abbruch nach (Fall in `fixtures/terminal-lifecycle/cases.json` und, wenn möglich, E2E mit einem Ersatz-Anbieter) und scheitert vor der Änderung.
- [x] Nach der Änderung wird ein direktes Terminal beim Neuladen gehalten; ohne neue Seite innerhalb der Frist endet es wie eine Shell.
- [ ] Die Schritte zeigen den Fehler nicht mehr.

## Comments

Aus dem Code gelesen am 2026-12-16 (`detachWindow` in `src/shared/terminal/terminal-lifecycle.ts`), noch nicht nachgestellt. Der Puffer für das Bild nach dem Neuladen kommt mit 78; hier reicht, dass der Prozess lebt.

2026-12-16: Nachgestellt im Lebenszyklus (Fälle zu terminal/73 in `fixtures/terminal-lifecycle/cases.json`): Vor der Änderung beendete `detach-window` mit `reload` ein direktes Terminal (`kill` `hangup`); betroffen ist der Weg über `directCommand` (Gemini). Codex läuft als Shell mit `agent` und überstand das Neuladen schon (E2E 70).

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits d61d6db37, 6e1a428b0, e77addc64). check:fast grün. Betroffen war nur Gemini (direktes Session-Terminal); Codex läuft als Shell mit `agent` und überstand das Neuladen schon. Kein E2E: Für Gemini gibt es keinen Ersatz-Anbieter. Kriterium 3 braucht eine Prüfung in der App.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: keine für dieses Ticket. Offen: Kriterium 3 (in der App prüfen, dass die Schritte den Fehler nicht mehr zeigen: Gemini, Neuladen). Kein Ersatz-Anbieter für Gemini, daher kein E2E; das Rot vor der Änderung ist im Lebenszyklus (Fälle in `fixtures/terminal-lifecycle/cases.json`) belegt, nicht in der App.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
