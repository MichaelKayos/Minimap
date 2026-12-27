# 04: Gemeinsame Bausteine aus den Draft-PRs

**What to build:** Welche Bausteine und Regeln legen mehrere Bereiche und Draft-PRs je für sich fest, wer ist je Anliegen zuständig, und wo genügt eine gemeinsame Funktion an der Stelle, an der zwei Fassungen auseinanderlaufen?

**Type:** research

**Status:** resolved

[Seither entschieden](../spec.md#seither-entschieden) · Draft-PRs #49, #61, #72, #75, #79, #100, #111 · Vorbild [always-on-agents/13](../../always-on-agents/issues/13-eine-regel-fuer-die-worktree-wahl.md) · [Ergebnis](../research/bausteine/ergebnis.md)

## Abnahmekriterien

- [x] Für jeden Kandidaten ist festgehalten, wo er heute spezifiziert ist und wie sich die Fassungen unterscheiden. Kandidaten sind Vorschlag und Bestätigung mit erneuter Prüfung, das ausgewählte Kontextpaket, die Zustellung genau einmal, die Trennung von Agent, Rolle, Anbieter-Session und Konto sowie das Belegen eines Tickets.
  - Prüfung: review · Tabelle Baustein → PR und Datei → Abweichung · manual
  - Beleg: manuell · Tabellen A bis E in [ergebnis.md](../research/bausteine/ergebnis.md), Abschnitt 1, gelesen aus `origin/main` (873ceb6f0) und den Branches der sieben PRs; Zitate je PR stichprobenartig mit `git grep` geprüft
- [x] Bekannte Abweichungen sind mitgezählt: always-on-agents/13 und /17 (Worktree-Wahl), workflows/24 (Ticket höchstens einmal beanspruchen) und die drei Budgetmodelle (Workflows, Inbox, #111). Für jede ist festgehalten, ob eine gemeinsame Funktion in einem Bereich sie schließt oder ob es eine bereichsübergreifende Änderung braucht (Experiment EXP-03 der Recherche).
  - Prüfung: review · Liste mit Ticket, Fassungen und Urteil · manual
  - Beleg: manuell · Abschnitt 2 in [ergebnis.md](../research/bausteine/ergebnis.md): 13 und 17 je mit einer Funktion in einem Bereich, workflows/24 und die Budgets bereichsübergreifend; Budgetwerte im Code nachgelesen (`mail-grants.ts`, `src/shared/agent-inbox/delivery.ts`, `src/main/workflows/policy/ledger.ts`). EXP-03 selbst lag nicht vor
- [x] Je Baustein gibt es eine Empfehlung mit einem zuständigen Bereich: gemeinsamer Port im Hauptprozess, gemeinsames Schema in `src/shared` oder getrennt lassen, jeweils mit Grund. Ein Ordner `src/main/harness` ist nicht vorgesehen.
  - Prüfung: review · Empfehlung berücksichtigt `docs/architecture.md` · manual
  - Beleg: manuell · Abschnitt 3 in [ergebnis.md](../research/bausteine/ergebnis.md), geprüft gegen `docs/architecture.md` und `.fallowrc.main.jsonc` auf `origin/main`
- [x] Die Verantwortlichen der PRs bekommen das Ergebnis als Kommentar. Kein PR wird von hier aus geändert. (Bedeutung am 2026-12-19 ersetzt: Folgetickets statt Kommentare; kein PR wird geändert, nichts auf GitHub gepostet.)
  - Prüfung: critical · Nutzer gibt die Kommentare frei · manual
  - Beleg: manuell · Nutzer 2026-12-19: Folgetickets statt Kommentare: [workflows/27](../../workflows/issues/27-gemeinsames-schema-fuer-bestaetigung.md) (Bestätigung), [agent-inbox/58](../../agent-inbox/issues/58-gemeinsames-schema-fuer-kontextpaket.md) (Kontextpaket), [agent-inbox/59](../../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md) (genau einmal), [agents-actors-and-personas/68](../../agents-actors-and-personas/issues/68-gemeinsames-schema-fuer-identitaet.md) (Identität), Kommentar zu [workflows/24](../../workflows/issues/24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) (Ticket belegen)

## Comments

**2026-12-19:** Nach [ollama-integration/10](../../ollama-integration/issues/10-minimap-mcp-werkzeuge.md) gibt es zum Baustein „je ein stdio-MCP-Server nach dem Studio-Muster“ eine gebaute Gegenform: Die Ollama-Schleife ruft Minimaps eigene Werkzeuge (Erweiterungen, Studio, Inbox-Mail) direkt im Prozess über ihr Register auf (`src/main/local-agent/registry.ts`, G8, G28). Status unverändert.

**2026-12-19 (Nutzer):** Keine PR-Kommentare, stattdessen Folgetickets je Empfehlung im zuständigen Bereich (Liste im Beleg von Kriterium 4). Nichts wurde auf GitHub gesendet. Die vorbereiteten Kommentartexte in [ergebnis.md](../research/bausteine/ergebnis.md), Abschnitt 5, bleiben als Material. Das Budget bleibt getrennt bei laufgrenzen ([01](../../laufgrenzen/issues/01-grenzen-je-ebene.md), entschieden).

**2026-12-19:** Die Kommentartexte für alle sieben PRs stehen vorbereitet in [ergebnis.md](../research/bausteine/ergebnis.md), Abschnitt 5, und warten auf die Freigabe des Nutzers. Nichts ist auf GitHub gesendet, kein PR geändert. #49 und #111 sind seit dem 18.12.2026 gemergt; für sie kommt statt eines PR-Kommentars auch ein Folgeticket im Bereich in Frage. Der Status bleibt bis zur Freigabe `needs-triage`.

**2026-12-23, Nachtrag zu M1–M11** ([Minimap-Agenten](../../agents-actors-and-personas/specs/minimap-agenten.md), Entscheidungen des Nutzers vom 20. Dezember; bei Widerspruch gelten sie):

- **M1:** Minimap-Agenten bekommen ein eigenes Modul (`src/shared/agents/`, `src/main/agents/`) mit Laufzeit und Gedankenaufbau. Das ist ein Bereich mit eigenem Besitz, kein Rahmen um alle: Autopilot, Workflows, Inbox und Studio bleiben Besitzer ihrer Läufe. Die Empfehlung hier, kein gemeinsamer Ordner und kein `src/main/harness`, gilt weiter.
- **M4:** Das Mini-Brain ruft Operationen der Agenten-API über dasselbe Tor wie jeder Agent. Ein weiterer Baustein entsteht dadurch nicht.
- **Stand der Bausteine (abgeleitet):** siehe [Seither entschieden](../spec.md#seither-entschieden). Der Baustein „je ein stdio-MCP-Server“ ist mit ADR 0034 und 0047 beantwortet: ein Server `minimap`.

## Answer

Fünf Bausteine sind mehrfach festgelegt, jeweils mit eigenen Namen und Antwortwörtern. Die Tabellen je Baustein, die Urteile und die vorbereiteten Kommentare stehen in [ergebnis.md](../research/bausteine/ergebnis.md).

**Wo es auseinanderläuft:**

- **Bestätigung mit erneuter Prüfung:** Es gibt fünf Fassungen: Workflows im Code, #100, #75, #79 und #111 im Code. Der Stand heißt dort `revision`, `version` oder Basisrevision. Die Freigabe gilt einmal, bis zum Widerruf oder 8 h im Speicher.
- **Kontextpaket:** Sieben Inhaltslisten. Sie sind sich nur darin einig, was nicht hineingehört: keine Session, kein Konto, keine Rechte, keine absoluten Pfade.
- **Zustellung genau einmal:** Die Regel „gleiche ID und gleicher Inhalt ergeben denselben Beleg“ ist in der Inbox, in #111 und in den Workflows gebaut und in #100 geplant. Die Antwortwörter sind vier verschiedene: No-op/Konflikt, `invalid-input`, `duplicate` und `conflict`. Der Ereignisstrom aus #49 ist ein anderer Baustein und gehört zu 03.
- **Identität:** Es gibt fünf Zerlegungen. Nur #79 kennt Persona und Simulation. Ein Konto führen nur #111 und #100; die Inbox nutzt die Anmeldung des Nutzers, #75 ein Konto nur für Codex, #79 keines.
- **Ticket belegen:** Vier Wege kennen einander nicht: der Autopilot mit `ticketClaim` und der Ordnerreservierung, der Workflow-Auslöser auf `ready-for-agent`, `Status: claimed` und #72. Zwei weitere Dinge heißen ebenfalls „claim“: die Lease einer Zustellung in der Inbox und `ledger.claim` der Workflows für das Budget.

**Bekannte Abweichungen:**

- **always-on-agents/13:** Durch `preferredOf` in `src/shared/git/worktree-preselect.ts` geschlossen.
- **/17:** Schließt im eigenen Bereich, sobald dessen Entscheidung fällt. `ticketWorktree` liefert heute nie `merged`, `preselectWorktree` filtert ihn.
- **workflows/24:** Braucht eine bereichsübergreifende Änderung. Autopilot und Workflows importieren sich nach `.fallowrc.main.jsonc` nicht gegenseitig, und die Ordnerreservierung des Autopiloten schützt den Schreiber, nicht das Ticket. Eine Reservierung je Ticket muss der Zusammenbau beiden einsetzen.
- **Drei Budgetmodelle:** Sie messen Verschiedenes: Kosten und Tokens, Grenzen je Kette und Aktionen je Freigabe. Die Entscheidung ist bereichsübergreifend und liegt bei laufgrenzen/01.

**Empfehlungen:** Es gibt keinen gemeinsamen Ordner im Hauptprozess und kein `src/main/harness`.

| Baustein | Was | Zuständiger Bereich |
|---|---|---|
| Bestätigung | Schema in `src/shared` | workflows |
| Kontextpaket | Schema in `src/shared` | agent-inbox |
| Beleg „genau einmal“ | reine Funktion in `src/shared`, Zustellung über den vorhandenen Beitrag `agentDelivery` | agent-inbox |
| Identität | Schema in `src/shared` | agents-actors-and-personas |
| Ticket belegen | reine Funktion in `src/shared/workflow` und eine Reservierung je Ticket, die der Zusammenbau Autopilot und Workflows einsetzt | workflows/24 |
| Budgets | getrennt lassen | laufgrenzen |

**Nebenbefunde:**

- #100 vergibt ADR 0027 und 0028 sowie `native-agent-sessions/46–54`, die auf `main` schon belegt sind.
- Der stdio-MCP-Start läuft in #49 mit `strict`, in #100 ohne.
