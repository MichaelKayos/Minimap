# 04: Werkzeuge in nativen Sessions ohne `--safe-mode`

**What to build:** Native Claude-Sessions starten ohne `--safe-mode`, wenn Minimap ihnen Werkzeuge mitgibt; die Rechte kommen über `--settings` mit `permissions.allow`, und die Sicherheitsfolgen sind geprüft.

**Type:** task

**Status:** wontfix — weiter in agenten-zugriff/11, 23 und 27

[Spec](../spec.md) · [01](01-spike-deklaratives-werkzeug.md) (Ergebnis, `research/spike-01/evidence/bisect-native.txt`) · [02](02-rechte-eines-werkzeugs-grillen.md) · `src/main/adapters/claude-native/request.ts`, `src/main/adapters/claude-native/activities.ts`

Entscheidung des Nutzers am 2026-12-19: `--safe-mode` wird für native Sessions aufgegeben, wenn Minimap Werkzeuge mitgibt. Der Spike zeigt: `--safe-mode` lässt auch Server aus `--mcp-config` weg; ohne `--safe-mode` ging derselbe Argumentsatz, mit Freigabe über `--settings` (`permissions.allow`). Geprüft ist das nur als Argumentsatz mit `-p`, nicht als native Session mit `--input-format stream-json` und Steuerprotokoll. Offen bleibt, was `--safe-mode` sonst abschaltet (CLAUDE.md, Skills, Plugins, Agenten); das klärt die Sicherheitsprüfung unten.

## Abnahmekriterien

- [ ] Die Startargumente einer nativen Session enthalten `--safe-mode` nur, wenn keine Werkzeuge mitgegeben werden. Mit Werkzeugen fehlt es, und `--mcp-config`, `--strict-mcp-config` und die Freigabe über `--settings` mit `permissions.allow` stehen im Satz. Die Freigabe nennt nur die mitgegebenen Werkzeuge.
  - Prüfung: standard · Unit-Test der Argumente beider Fälle · manual
- [ ] `claude-native/activities.ts` verlangt beim init nicht mehr leere `mcp_servers`, wenn Werkzeuge mitgegeben wurden, und lässt genau diese Server und Werkzeuge zu. Ein unbekannter Server oder ein unbekanntes Werkzeug wird weiter abgelehnt, mit einem Grund aus geschlossener Menge. Ohne Werkzeuge gilt die heutige Prüfung.
  - Prüfung: review · Unit-Test: bekannte Werkzeuge, fremder Server, leerer Fall · manual
- [ ] Eine Sicherheitsprüfung hält fest, was ohne `--safe-mode` zusätzlich wirkt (CLAUDE.md, Skills, Plugins, Agenten, Hooks, Slash-Befehle) und welche Argumente den Schutz ersetzen (`--setting-sources ""`, `--restricted`, `--settings {"disableAllHooks":true}`, `--disable-slash-commands`). Sie nennt jeden Rest als Risiko oder schließt ihn.
  - Prüfung: critical · Sicherheitsprüfung gelesen und vom Nutzer bestätigt · manual
- [ ] Die Konfiguration von Claude Code bleibt unverändert: Weder Projekt- noch Nutzerdateien ändern sich, alles geht über Argumente beim Start (ADR 0028). Belegt mit einem Vergleich vor und nach einem Lauf, wie im Spike.
  - Prüfung: critical · Vergleich der Konfigurationsdateien vor und nach dem Lauf · manual
- [ ] Der Weg ist an einer echten nativen Session mit Steuerprotokoll geprüft (nicht nur `-p`): Das Werkzeug wird geladen, ein erlaubter Aufruf geht durch, ein Aufruf ohne Recht des Aufrufers wird mit einem Grund abgelehnt.
  - Prüfung: review · Lauf mit Protokoll des Gateways · manual

## Comments

- 2026-12-20, Triage: Dieses Ticket trägt Kriterium 1 des geschlossenen Spikes [01](01-spike-deklaratives-werkzeug.md) für native Sessions: Kriterium 4 (Konfiguration von Claude Code unverändert) und Kriterium 5 (echte native Session mit Steuerprotokoll).
- 2026-12-20, Triage: `needs-info`, bis das Rechte-Grilling [02](02-rechte-eines-werkzeugs-grillen.md) entschieden ist. Entschieden: Das deklarative Gateway (Spike: etwa 12–19 Personentage) bekommt später eigene Tickets und wird jetzt nicht gebaut; native Claude-Sessions bekommen bis dahin keine Werkzeuge. Die Kriterien gelten unverändert für den späteren Bau.
- 2026-12-20 · Bezug: agenten-zugriff (#280)/11 gibt Claude nativ den Server `minimap` der Agenten-API über `--mcp-config` und behält `--safe-mode` (`isolated` in `src/main/adapters/claude-native/access.ts`). Nach Spike 01 lädt Claude ihn so nicht. Dieses Ticket entscheidet den Weg und die Sicherheitsprüfung für beide; agenten-zugriff/11 Kriterium 2 wartet darauf.
- 2026-12-23: Entfällt, der Nutzer hat zugestimmt. Am 21. Dezember hat er entschieden, dass `--safe-mode` nur noch eine Einstellung ist, ab Werk aus. Gebaut hat das [agenten-zugriff/11](../../agenten-zugriff/issues/11-native-sessions-blick-und-werkzeuge.md). Wie `minimap` in native Sessions kommt, legt [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) fest: gemessen in [23](../../agenten-zugriff/issues/23-spike-zustellung-des-einen-servers.md), gebaut in [27](../../agenten-zugriff/issues/27-ein-zustellweg-je-anbieter.md). Die Sicherheitsprüfung (Kriterium 3, critical) ist nach agenten-zugriff/23 umgezogen.
