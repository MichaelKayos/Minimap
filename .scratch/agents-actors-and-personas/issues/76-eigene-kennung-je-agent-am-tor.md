# 76: Eigene Kennung je Agent am Tor

**What to build:** Jeder Agent ruft das Tor mit der `id` aus seinem Profil; der mitgelieferte Agent heißt `assistant`, und Sessions ohne Agenten bleiben `minimap`.

**Type:** task

**Blocked by:** 75, agenten-zugriff/22

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 34, 89

**Anforderungen:** A16, A22

Heute: `SESSION_AGENT_ID` in `src/shared/agent-api/caller-tokens.ts`; `minimapAgentCaller` in `src/main/agent-api/callers.ts` ist vorbereitet.

## Abnahmekriterien

- [ ] Ein Lauf eines Agenten bekommt ein Token mit seiner Kennung; ein Zugriff, der einem Agenten erteilt ist, gilt nicht für einen anderen.
  - Prüfung: critical · Test mit zwei Agenten in einer Umgebung · manual
- [ ] Der mitgelieferte Agent trägt die Kennung `assistant` und den Anzeigenamen „Minimap“ und erbt keine Erteilung von `minimap` (E89).
  - Prüfung: critical · Test: Erteilung für `minimap`, Aufruf als `assistant` wird abgewiesen · manual
- [ ] Sessions ohne Agenten laufen unverändert unter `minimap`.
  - Prüfung: standard · Bestehende Tests der Tokens je Session laufen · manual

## Comments
