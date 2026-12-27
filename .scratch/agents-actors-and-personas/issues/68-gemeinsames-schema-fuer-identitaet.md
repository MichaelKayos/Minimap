# 68: Gemeinsames Schema für Identität von Agent, Rolle, Anbieter-Session und Konto

**What to build:** Ein Schema in `src/shared` trennt Akteur (Mensch, Agent), Agent-ID (Profil), Rolle, Anbieterinstanz, `SessionId` und Konto, mit Persona und Simulation als optionaler Perspektive, damit die fünf Zerlegungen der PRs eine Form nutzen.

**Type:** task

**Status:** needs-triage — zurückgestellt, braucht eine neue Entscheidung

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein D) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 D und 3 · `src/shared/brands.ts` (`SessionId`)

Entscheidung des Nutzers am 2026-12-19: Folgeticket statt PR-Kommentar. Die Recherche fand fünf Zerlegungen; nur #79 kennt Persona und Simulation. Ein Konto führen nur #111 und #100; die Inbox nutzt die Anmeldung des Nutzers, #75 ein Konto nur für Codex, #79 keines. Konto und Anbieterinstanz liest der Bereich aus `agent-providers`.

## Abnahmekriterien

- [ ] Ein Valibot-Schema in `src/shared` beschreibt die Identität: `actor` (Mensch, Agent), Agent-ID, Rolle, Anbieterinstanz, `SessionId` (vorhandene Marke), Konto. Persona und Simulation sind optionale Perspektive, kein Pflichtfeld.
  - Prüfung: standard · Unit-Test des Schemas · manual
- [ ] Mindestens ein gebauter Verbraucher nutzt das Schema (etwa die Inbox oder die Delegation aus #111) statt seiner eigenen Form; ohne Verbraucher meldet fallow das Schema als toten Code. `npm run quality:change` meldet keinen neuen Fund.
  - Prüfung: standard · Unit-Test des Verbrauchers, Befehl · manual
- [ ] Eine Tabelle ordnet die fünf Zerlegungen (#111, #100, #75, #79, Inbox) dem Schema zu und nennt, was je Fassung fehlt oder abweicht; die offenen PRs können vor dem Bau darauf zeigen.
  - Prüfung: review · Tabelle im Ticket · manual
- [ ] Ob das Konto ein Feld der Identität ist oder getrennt bleibt (nur #111 und #100 führen eines), ist entschieden und begründet; die Grenze zu `agent-providers` ist benannt.
  - Prüfung: review · Abschnitt im Ticket · manual

## Comments

- 2026-12-20, Triage: zurückgestellt, bis ein verbrauchender Draft-PR gemergt ist. Regel der Triage für die gemeinsamen Schemas: gebaut wird nur, wo schon mindestens zwei Verbraucher gebaut sind. Neu ist Kriterium 2: Mindestens ein Verbraucher wird angeschlossen, sonst meldet fallow toten Code.
- 2026-12-20 · Bezug: agenten-zugriff (#280)/15: `Caller`, `AgentId` und `ClientId` in `src/shared/agent-api/caller.ts` sind ein gebauter Verbraucher; der fremde Client (benanntes Client-Token) ist eine weitere Art von Akteur, die hier fehlt. Damit kann die Regel „zwei Verbraucher“ erfüllt sein.
- 2026-12-23, abgeleitet: Zwei Formen sind inzwischen gemergt und unterscheiden sich mit Grund.
  - **Agenten-API** ([ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md), `src/shared/agent-api/caller.ts`): Ein Zugriff hängt am Agenten oder am Client-Token und an der Umgebung, nie an einer Session. Alle Sessions des Agenten erben ihn.
  - **Arbeitsstände** ([ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md), `src/shared/work-contexts/access.ts`): Eine Freigabe prüft Session, Anbieterinstanz, Agent und Konto getrennt; ein Wechsel verlangt eine neue Bestätigung.

  Ein gemeinsames Schema müsste eine der beiden Regeln aufweichen oder fast nur aus optionalen Feldern bestehen. **Neu zu entscheiden:** Ist ein Schema noch sinnvoll? **Empfehlung:** nein, nur die Zuordnungstabelle aus Kriterium 3. Kriterien 1 und 2 entfielen dann. Entschieden ist das nicht.
