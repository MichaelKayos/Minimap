# 68: Gemeinsames Schema für Identität von Agent, Rolle, Anbieter-Session und Konto

**What to build:** Ein Schema in `src/shared` trennt Akteur (Mensch, Agent), Agent-ID (Profil), Rolle, Anbieterinstanz, `SessionId` und Konto, mit Persona und Simulation als optionaler Perspektive, damit die fünf Zerlegungen der PRs eine Form nutzen.

**Type:** task

**Status:** needs-triage

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein D) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 D und 3 · `src/shared/brands.ts` (`SessionId`)

Entscheidung des Nutzers am 2026-12-19: Folgeticket statt PR-Kommentar. Die Recherche fand fünf Zerlegungen; nur #79 kennt Persona und Simulation. Ein Konto führen nur #111 und #100; die Inbox nutzt die Anmeldung des Nutzers, #75 ein Konto nur für Codex, #79 keines. Konto und Anbieterinstanz liest der Bereich aus `agent-providers`.

## Abnahmekriterien

- [ ] Ein Valibot-Schema in `src/shared` beschreibt die Identität: `actor` (Mensch, Agent), Agent-ID, Rolle, Anbieterinstanz, `SessionId` (vorhandene Marke), Konto. Persona und Simulation sind optionale Perspektive, kein Pflichtfeld.
  - Prüfung: standard · Unit-Test des Schemas · manual
- [ ] Eine Tabelle ordnet die fünf Zerlegungen (#111, #100, #75, #79, Inbox) dem Schema zu und nennt, was je Fassung fehlt oder abweicht; die offenen PRs können vor dem Bau darauf zeigen.
  - Prüfung: review · Tabelle im Ticket · manual
- [ ] Ob das Konto ein Feld der Identität ist oder getrennt bleibt (nur #111 und #100 führen eines), ist entschieden und begründet; die Grenze zu `agent-providers` ist benannt.
  - Prüfung: review · Abschnitt im Ticket · manual

## Comments
