# Agent Inbox – Researchreport

Stand: 2026-12-11. Begleitdokument zur [Spec](../../spec.md).

## 1. Methode, Umfang und Grenzen

Desk Research entlang acht fachlicher Perspektiven: Product/Market, Developer Experience und User Research, UX/Accessibility, Agenten-Orchestrierung, Provider/Auth, Dateipersistenz/Recovery, Security/Privacy sowie Engineering/QA. Keine eigenständigen Subagents standen in dieser Sitzung zur Verfügung; die Perspektiven wurden als getrennte Recherche- und Review-Arbeitsstränge durch einen Assistenten bearbeitet. Es gab keine Nutzerinterviews, keinen Benchmark, keine lokale CLI-Ausführung und keine visuelle Prüfung der App. Produktdokumentation zeigt dokumentierte Fähigkeiten, nicht unbedingt tatsächliches Verhalten jeder Version. Öffentliche Issues sind qualitative, versionsspezifische Hinweise; Häufigkeit und aktueller Reproduktionsstatus sind ungeklärt. Die unveröffentlichte Minimap-Produktrecherche vom 10.12. war nicht zugänglich; ihre in der Spec hinterlassenen Hinweise wurden übernommen. Keine Erfindung weiterer interner Befunde.

## 2. Interne Ausgangslage

Geprüfter Head: `13bea40cf357e1a535f6ec7ba9003cbb80554fce` in [PR20](https://github.com/MichaelKayos/Minimap/pull/20), zum Abrufzeitpunkt offen, Draft. Interne Referenzen am unveränderlichen Commit:

- [I01: bestehende Agent-Inbox-Spec (damals „Message Inbox“)](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/.scratch/message-inbox/spec.md): Handoff, begründete Fragen, ruhige Notifications, keine zweite Attention-Zählung.
- [I02: Sessions-Spec](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/.scratch/sessions/spec.md): Claude-first und zweiter Provider nach Nutzerprobe, Capability-Probe statt Versionsannahmen.
- [I03: Agent-SDK-Integration](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/.scratch/sessions/research/agent-sdk-integration.md): Unterscheidung zwischen eigenen SDK-Sessions und fremden laufenden CLI-Sessions, native Background-/Attach-Integration, Status und Hooks. Die ersten relevanten Abschnitte wurden gelesen, nicht die gesamte Datei.
- [I04: Session Templates](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/.scratch/session-templates/spec.md): Markdown-Profile als vertrautes Konfigurationsmuster; Vorlagen und Permissions sind getrennt.
- [I05: Tracker-Konventionen](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/docs/agents/issue-tracker.md): bestehende Area-Frontmatter und Research-Pfade beibehalten, keine erfundenen Ticketnummern.
- [I06: Stack](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/package.json): Electron, Vue, Pinia, TS, chokidar 6, Valibot, SDK, Vitest/Playwright/Stryker. Keine neue Bibliothek als zwingend voraussetzen.
- [I07: User Flows](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/docs/user-flows.md): Projektumgebungen, Navigation, Session- und Statuskonzepte.
- [I08: Architektur](https://github.com/MichaelKayos/Minimap/blob/13bea40cf357e1a535f6ec7ba9003cbb80554fce/.scratch/architecture/specs/architektur.md): Ports/Adapter, Main/Renderer-Vertrag und Plattformen.

AGENTS.md im Root konnte über GitHub am Head nicht gelesen werden (404); keine Aussagen über seinen Inhalt. Die UI- und Codearchitektur wurde auf Dokument-/Dependency-Ebene untersucht, kein vollständiger Sourcecode-Audit. Die PR-Beschreibung berichtet erfolgreiche Checks auf einem früheren Commit; daraus folgt keine Verifikation des aktuellen Heads.

## 3. Externe Quellen (abgerufen am 2026-12-11)

| ID | Quelle | Dokumentierte bzw. berichtete Erkenntnis | Ableitung |
|---|---|---|---|
| R01 | [Claude Code – Agent Teams](https://code.claude.com/docs/en/agent-teams) | Team-Sessions kommunizieren direkt und koordinieren Aufgaben. | Agentenidentität, direkte Zustellung, keine Abhängigkeit von internen Mailbox-Formaten. |
| R02 | [Claude Code – programmatic/headless](https://code.claude.com/docs/en/headless) | Nichtinteraktive CLI, strukturierte Ergebnisse und Streaming. | Technischer Kandidat; isolierte Turn-Adapter, Capability-Gate. |
| R03 | [Claude Code – Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) und [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) | Native unveränderte CLI mit eigenem Nutzerlogin unter Bedingungen möglich; Drittanbieter-Authentifizierung und Intermediation eingeschränkt. | Rechtliche/produktseitige Freigabe vor automatischer Subscription-Ausführung; keine eigenen Login-Tokens. |
| R04 | [Codex CLI reference](https://learn.chatgpt.com/docs/cli/reference) und [developer commands](https://learn.chatgpt.com/docs/developer-commands?surface=cli) | `exec`, Resume, JSONL, native Anmeldung; Queue-Funktion versionsabhängig prüfen. | Gemeinsamer Runtime-Vertrag mit capability-aware UI. |
| R05 | [Codex authentication](https://learn.chatgpt.com/docs/auth?surface=cli) | Native ChatGPT-Anmeldung und API-Key unterscheiden sich; Empfehlung für CI/CD ist API-Key. | Keine pauschale Subscription-Zusage für unbeaufsichtigte Automatisierung. |
| R06 | [MCP Agent Mail](https://github.com/Dicklesworthstone/mcp_agent_mail) | Agentenidentitäten, Markdown-Archive, Thread-Suche, Git/SQLite, advisory file leases und MCP-Schnittstelle. | Engste strukturelle Referenz; Minimap speichert eine kanonische Datei je Nachricht und nutzt lokale Ausführung. |
| R07 | [OpenClaw Session tools](https://docs.openclaw.ai/concepts/session-tool) | Session-übergreifendes Messaging und steuerbare Agenten-Interaktion. | Explizite Kontaktfreigabe, begrenzte Antwortschleifen, Abbruch. |
| R08 | [AutoGen – Selector Group Chat](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html), [Termination](https://microsoft.github.io/autogen/dev/user-guide/agentchat-user-guide/tutorial/termination.html), [Human-in-the-loop](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/human-in-the-loop.html) | Sprecherwahl, Abbruchbedingungen und persistierbarer Wiedereinstieg mit Menschen. | Deterministische adressierte Aktivierung als Standard; begrenzte Runde, spätere dynamische Auswahl. |
| R09 | [A2A – Specification](https://a2a-protocol.org/latest/specification/), [Task lifecycle](https://github.com/a2aproject/A2A/blob/main/docs/topics/life-of-a-task.md) | Nachricht, Task, Artifact und Context getrennt; Input- und Fehlerzustände. | Trennung Message, Delivery, Run, Ticket und Artefakt. A2A nicht im MVP implementieren. |
| R10 | [Slack threads](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions), [Notifications](https://slack.com/help/articles/360025446073-Guide-to-Slack-notifications) | Gezielte Hinweise für Direktnachrichten, Erwähnungen und verfolgte Threads. | Empfänger, Threadliste, leise Informationsmeldungen. |
| R11 | [GitHub notifications inbox](https://docs.github.com/en/subscriptions-and-notifications/how-tos/viewing-and-triaging-notifications/managing-notifications-from-your-inbox) | Filter und Erledigt-Triage neben ungelesener Aktivität. | Unread, menschliche Aktion und Zustellung getrennt. |
| R12 | [Chokidar README](https://github.com/paulmillr/chokidar/blob/main/README.md) | Normalisierte Watcher-Events, Atomic/Chunked-Write-Hilfen, Scope und Symlink-Optionen. | Watcher + Reconciliation + Journal, keine Gleichsetzung von Event und Delivery. |
| R13 | [Electron Security](https://www.electronjs.org/docs/latest/tutorial/security) | Isolation, Sandbox, kontrollierte IPC und sichere Links. | Main-Prozess kontrolliert Dateisystem und Prozesszugriff; Markdown ist untrusted. |
| R14 | [SDK-Dokumentationskonflikt #512](https://github.com/anthropics/claude-agent-sdk-typescript/issues/512) | Öffentliche Frage zur Abgrenzung SDK-/CLI-Subscription-Regeln (Okt. 2026). | Nicht als rechtliche Quelle verwenden; zeigt Bedarf an Anbieterklärung. |

## 4. Qualitative User-Research-Signale

| ID | Öffentliche Rückmeldung / Quelle | Problem | Produktantwort | Konfidenz |
|---|---|---|---|---|
| U01 | [Claude Code #34668](https://github.com/anthropics/claude-code/issues/34668) | Agent reagiert nach längerem Polling nicht; manuelles Eingreifen erforderlich. | Queue-Alter, Watcher-Reconciliation, Timeouts, kein stilles Warten. | mittel für Existenz des Problems, niedrig für Verbreitung |
| U02 | [Claude Code #85963](https://github.com/anthropics/claude-code/issues/85963), 12.08.2026 | Nachricht erreicht Verarbeitung erst am Turn-Ende. | Busy/queued sichtbar, keine Zusage sofortiger Unterbrechung. | mittel/niedrig |
| U03 | [Claude Code #100013](https://github.com/anthropics/claude-code/issues/100013), Herbst 2026 | Nach Neustart Nachrichten an veraltete Teamidentität. | Agent-ID von Session-ID trennen, Recovery, `uncertain`. | mittel/niedrig |
| U04 | [Claude Code #25383](https://github.com/anthropics/claude-code/issues/25383) | Als gelesen markierte Nachricht laut Bericht noch nicht verarbeitet. | Lesestatus, Zustellung und Run getrennt. | mittel/niedrig |
| U05 | [Claude Code #38932](https://github.com/anthropics/claude-code/issues/38932) | Wartende Lead-Session verarbeitet vorhandene Resultate erst bei Eingriff. | Nachweis über persistierte Antwort und Verarbeitungsstatus, keine UI-abhängige Orchestrierung. | mittel/niedrig |
| U06 | [MCP Agent Mail Problem Statement](https://github.com/Dicklesworthstone/mcp_agent_mail#why-this-exists) | Manuelles Weiterleiten und Konflikte paralleler Agenten werden als Motivation genannt. | Handoff mit Links, lokale Chat-Historie, später optional File-Leases. | mittel als Herstellerbeschreibung, kein unabhängiger Nutzernachweis |

IDs U01–U06 gelten nur für diesen Report und sind nicht identisch mit U02 der internen Recherche vom 10.12. Die Issue-Berichte sind nicht unabhängig verifiziert und teilweise agentengeneriert. Keine Aussage über Fehlerprävalenz oder aktuelle Behebung. Der stärkste testbare JTBD bleibt: Nachricht ohne menschliches Relay zuverlässig zustellen und bei Ausfall wiederfinden.

## 5. Vergleich der Lösungsansätze

| Ansatz | Stärke | Grenze für Minimap | Entscheidung |
|---|---|---|---|
| Claude-native Team-Mailbox | direkte agentische Zusammenarbeit | Providerbindung, Session-/Versionsgrenzen | Capability nutzen, nicht internes Format kopieren |
| MCP Agent Mail | interoperable adressierte Kommunikation, Markdown + Index | zusätzlicher Dienst, anderes Datenmodell | Muster übernehmen; kein verpflichtender Server |
| OpenClaw / AutoGen | flexible Gesprächssteuerung | höhere Orchestrierungskomplexität | kleine deterministische Policy zuerst |
| A2A | sauberer interoperabler Vertrag | Netzwerkprotokoll und Discovery für lokalen MVP überdimensioniert | Domänenmodell kompatibel denkbar halten |
| Slack/GitHub UX | vertraute menschliche Kommunikation und Triage | keine agentische Zustellgarantie | Interaktionsmuster übernehmen |
| File-only ohne Journal | minimal und transparent | Wiederanlauf, doppelte Zustellung, Fehlerzustände | verwerfen |
| File-first mit lokalem Journal | klare kanonische Nachricht + zuverlässige Zustellung | zusätzlicher lokaler Zustand, Migration und Recovery | empfehlen |

Keine pauschale Marktführerschaft: Der differenzierende Produktansatz ist die Kombination aus lokalem Markdown-Verlauf, providerneutralen Identitäten, menschlicher Inbox, Session/Board-Bezug und kontrollierter Aktivierung. Diese Kombination ist als Hypothese zu testen; es wurde keine vollständige Wettbewerbsmarktinventur durchgeführt.

## 6. Review nach Perspektive und Traceability

| Perspektive | Befund / größtes Risiko | Spec-Verweis | Weiterer Validierungsbedarf |
|---|---|---|---|
| Product / Market | Inbox als Kommunikation, nicht zweite Task-Verwaltung | §1–2, MI-12/15 | Pilotvergleich gegen Terminal-Workflow |
| Developer Experience | Direkte Dateien sind einfach, aber Autor-ID nicht beweisbar | §4.6, MI-04/11 | Writer-SOP mit realen Agenten testen |
| UX / Accessibility | Unread, Aktion und Fehler dürfen nicht gleich aussehen | §7, MI-06/14 | Clickdummy, Keyboard, Screenreader |
| Agent Orchestration | Broadcast-Kaskade und Deadlocks | §5, MI-05/09 | Fake-Runtime, Kausalketten, Fairness |
| Provider / Compliance | Subscription-Login nicht mit SDK-/CI-Rechten verwechseln | §6, MI-13/16 | aktuelle Policy/Anbieterklärung und native CLI-Spikes |
| Data / Reliability | Watcher-Ereignis ist kein dauerhaftes Receipt | §4–5, MI-07/08 | Crash-Injection, Dateiraces, Journal-Verlust |
| Security / Privacy | Externe Dateien, Prompt Injection, Pfade, Checkout | §4.6, §9.1, MI-11 | Security-Review, negative Fixtures |
| Engineering / QA | bestehende Adapter und UI wiederverwenden, Kosten der E2E begrenzen | §9–10 | Repo-Code-Spike, Windows/macOS-Tests, bestehende Gates |

## 7. Priorisierte Produktlücken und Hypothesen

1. P0: persistente Adressierung und garantierte lokale Aufnahme, separate Zustellzustände, kontrollierter Wiederanlauf (U01–U05, R12).
2. P0: Agentenprofile, kontrollierte Agent-zu-Agent-Kommunikation, native CLI-Integration nach Gate (R01–R08).
3. P0: gezielte Human-in-the-loop-Fragen und strukturierte Handoffs, kein zweiter Ticketstatus (I01, R09–R11).
4. P0: einheitliche Attention-Sicht, Trust, Schleifenschutz und transparenter Stop (I01, R08, R13).
5. P1: Codex-Adapter, Volltextsuche, differenzierte Notification-Optionen nach Pilot (I02, R04–R06, R10).
6. P2: standardisierter MCP-Schreibzugriff, dynamische Sprecherwahl, File-Leases, Multi-Machine nur bei bestätigtem Bedarf (R06–R09).

## 8. Nächste Research- und Grilling-Aufgaben

- Mit vorhandener Minimap-UI und einem repräsentativen Pilotprojekt den Clickdummy durchführen; Testaufgaben in Spec §7.5. Beobachtungen als Evidenz, Wünsche als Hypothesen notieren.
- Reale Claude- und Codex-Versionen mit nativer Nutzeranmeldung prüfen: strukturierte Ausgabe, Session-Korrelation, Busy, Stop, Resume, Permissions, Quota, Accountwechsel. Keine unbeaufsichtigte Ausführung ohne Provider-Freigabe.
- Durables Journal und Root-Zuordnung für Worktrees/Fenster als technische Entscheidung belegen. Reale FS-Tests für Restart, Crash, Checkout, Netzwerk-/Sync-Verzeichnisse (falls unterstützt).
- Bestehenden „Was dich braucht“-Mechanismus in Code prüfen und gemeinsames Read Model festlegen.
- Entscheidungen D01–D16 der Spec protokollieren; danach Clickdummy und erst nach dessen Validierung Umsetzungstickets. Keine unbestätigten Vorschläge als getroffene Entscheidungen deklarieren.
