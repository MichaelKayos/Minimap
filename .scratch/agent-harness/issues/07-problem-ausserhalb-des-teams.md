# 07: Das Problem außerhalb des Teams prüfen

**What to build:** Haben Entwickler außerhalb des Minimap-Teams dieselben Probleme mit Agentenläufen: auseinanderlaufende Regeln, unbegrenzte Läufe ohne Aufsicht, geerbte Zugangsdaten? Und wollen erfahrene Nutzer eine knappe Vorlage, die sie selbst ausbauen?

**Type:** research

**Status:** wontfix

[Spec](../spec.md) · Experimente EXP-17 und EXP-18 der Recherche ITER-01 (lokal unter `docs/research/feature-research/agent-harness/`)

Alle Belege der Recherche für das Problem stammen aus unseren eigenen Tickets. Solange das so bleibt, gilt die Empfehlung „umformen“ nur mit niedriger Zuversicht.

## Abnahmekriterien

- [ ] Mindestens sechs Entwickler außerhalb des Teams, die Claude Code oder Codex mit mehreren oder unbeaufsichtigten Sessions nutzen, sind befragt. Ergebnis: Wie viele haben in den letzten vier Wochen einen Lauf erlebt, der hängen blieb, zu teuer wurde oder an der falschen Stelle lief?
  - Prüfung: review · Notizen ohne Namen, Zählung je Problem · manual
- [ ] In denselben Gesprächen ist gefragt, ob erfahrene Nutzer ihre Vorlagen selbst aufbauen und eine knappe Vorlage als Startpunkt nutzen würden ([session-templates/13](../../session-templates/issues/13-knappe-vorlage-fuer-eigene-setups.md)).
  - Prüfung: standard · Antworten gezählt · manual
- [ ] Das Ergebnis ist in der Spec und als Folge-Iteration der Recherche festgehalten. Es kann die Empfehlung ändern.
  - Prüfung: standard · Abschnitt in der Spec · manual

## Comments

- 2026-12-20, Triage: `wontfix`. Entscheidung des Nutzers: keine Befragungen. Die Kriterien setzen sechs Gespräche mit Entwicklern außerhalb des Teams voraus; ohne sie ist das Ticket nicht erfüllbar. Die Empfehlung „umformen“ bleibt damit bei niedriger Zuversicht, ihre Belege stammen weiter aus den eigenen Tickets.
