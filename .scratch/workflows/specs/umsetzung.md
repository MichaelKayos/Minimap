# Workflows · Umsetzung

Ausgangsstand der [Abnahme](../spec.md#abnahme) ist `625d6f70d`. Die Planung baut auf diesem Stand auf. Entwurf und produktive Ausführung bleiben getrennt prüfbar. Die Quelldateien sind Einstiegspunkte relativ zu `src/`, die Tests spiegeln die Verzeichnisse. Pro Ticket arbeitet ein Codex-Agent in einem eigenen Worktree. Die Anzahl gleichzeitig aktiver Autoren richtet sich nach dem jeweils freien Speicher und den verfügbaren Kernen.

| Welle | Ticket | Abhängigkeiten | Einstiegspunkte | Autor |
|---|---|---|---|---|
| 1 | [01 Prozessmodell und Änderungen](../issues/01-prozessmodell-und-aenderungen.md) | — | `shared/workflows/model.ts`, `edit.ts` | Codex |
| 1 | [02 Canvas-Bedienung gemeinsam nutzen](../issues/02-canvas-bedienung-gemeinsam-nutzen.md) | — | `renderer/src/components/canvas/CanvasView.vue`, `composables/use-canvas-flow.ts` | Codex |
| 1 | [03 Projektdateien sicher verwalten](../issues/03-projektdateien-sicher-verwalten.md) | — | `main/workflows/files.ts`, `main/ports/environment-files.ts` | Codex |
| 2 | [04 BPMN-XML mit Diagrammlayout austauschen](../issues/04-bpmn-xml-mit-diagrammlayout-austauschen.md) | 01 | `shared/workflows/bpmn/`, `fixtures/workflows/` | Codex |
| 2 | [05 Aufgaben, Variablen und Modellprüfung](../issues/05-aufgaben-variablen-und-modellpruefung.md) | 01 | `shared/workflows/validation.ts`, `bindings.ts` | Codex |
| 2 | [06 Workflows als Hauptansicht öffnen](../issues/06-workflows-als-hauptansicht-oeffnen.md) | 02 | `renderer/src/frame/pages.ts`, `components/frame/SidebarViews.vue`, `MainPages.vue`, `stores/view.ts` | Codex |
| 3 | [07 Definitionen und Versionen anbinden](../issues/07-definitionen-und-versionen-anbinden.md) | 03, 04, 05 | `shared/contract/workflows.ts`, `main/ipc/routes/workflows.ts`, `main/app/`, `renderer/src/stores/workflows.ts` | Codex |
| 3 | [08 Workflow-Modus im Canvas modellieren](../issues/08-workflow-modus-im-canvas-modellieren.md) | 01, 02, 04, 05 | `renderer/src/components/workflows/WorkflowCanvas.vue`, `renderer/src/workflows/` | Codex |
| 3 | [09 Ablaufsteuerung ohne Nebenwirkungen](../issues/09-ablaufsteuerung-ohne-nebenwirkungen.md) | 01, 05 | `shared/workflows/engine/` | Codex |
| 4 | [10 Bibliothek und Entwürfe integrieren](../issues/10-bibliothek-und-entwuerfe-integrieren.md) | 06, 07, 08 | `renderer/src/components/workflows/Library.vue`, `shared/workflows/templates.ts`, `renderer/src/frame/` | Codex |
| 4 | [11 Aufgabeninspektor und Startformulare](../issues/11-aufgabeninspektor-und-startformulare.md) | 05, 08 | `renderer/src/components/workflows/inspector/`, `renderer/src/workflows/forms.ts` | Codex |
| 4 | [12 Laufjournal und Wiederaufnahme](../issues/12-laufjournal-und-wiederaufnahme.md) | 03, 07, 09 | `main/workflows/runs/`, `shared/workflows/journal.ts` | Codex |
| 5 | [13 Simulieren und schrittweise prüfen](../issues/13-simulieren-und-schrittweise-pruefen.md) | 09, 10, 11 | `renderer/src/components/workflows/simulation/`, `tests/e2e/` | Codex |
| 5 | [14 Lokale Rechte, Kosten und Geheimnisse](../issues/14-lokale-rechte-kosten-und-geheimnisse.md) | 07, 12 | `main/workflows/policy/`, `main/ports/`, `main/adapters/` | Codex |
| 5 | [15 Portabilität und Dokumentation](../issues/15-portabilitaet-und-dokumentation.md) | 07, 10 | `main/workflows/packages/`, `renderer/src/components/workflows/transfer/` | Codex |
| 6 | [16 Läufe überwachen und steuern](../issues/16-laeufe-ueberwachen-und-steuern.md) | 12, 13, 14 | `renderer/src/components/workflows/monitor/`, `renderer/src/frame/layout.ts`, `shared/contract/` | Codex |
| 6 | [17 Interaktive Prompts und menschliche Entscheidungen](../issues/17-interaktive-prompts-und-menschliche-entscheidungen.md) | 12, 14 | `main/workflows/interactive/`, `main/app/`, `renderer/src/components/workflows/decisions/` | Codex |
| 6 | [18 Dienstaufgaben und Kompensation](../issues/18-dienstaufgaben-und-kompensation.md) | 12, 14 | `main/workflows/services/`, `tests/fakes/` | Codex |
| 7 | [19 Git-Isolation und Integration](../issues/19-git-isolation-und-integration.md) | 16, 18 | `main/workflows/git/`, `main/git/`, `renderer/src/components/workflows/git/` | Codex |
| 7 | [20 Auslöser, Zeitpläne und Wartezustände](../issues/20-ausloeser-zeitplaene-und-wartezustaende.md) | 14, 16 | `main/workflows/triggers/`, `renderer/src/components/workflows/triggers/` | Codex |
| später | [21 Gemeinsame Agenten und Inbox einbinden](../issues/21-gemeinsame-agenten-und-inbox-einbinden.md) | 14, 16, 17, agent-inbox/29, agent-inbox/32, agent-inbox/34, agent-inbox/37 | `main/workflows/inbox/`, `renderer/src/components/workflows/agents/` | — |
| 7 | [22 KI-Entwurf und Qualitätsanalyse](../issues/22-ki-entwurf-und-qualitaetsanalyse.md) | 10, 11, 14, 17 | `main/workflows/assistant/`, `renderer/src/components/workflows/assistant/` | Codex |
| 8 | [23 Externe Dienste und Veröffentlichung](../issues/23-externe-dienste-und-veroeffentlichung.md) | 18, 19 | `main/workflows/integrations/`, `main/ports/`, `main/adapters/` | Codex |
| später | [24 Autopilot auf gemeinsamen Ablauf abbilden](../issues/24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) | 19, 20, 21, 28, always-on-agents/04, autopilot-dialog/04 | `main/workflows/autopilot/`, `main/app/`, `renderer/src/components/workflows/` | — |
| später | [25 Workflow-Zugriff über MCP](../issues/25-workflow-zugriff-ueber-mcp.md) | 20, 21, agent-inbox/31 | `main/workflows/mcp/`, `shared/contract/` | — |
| später | [26 Gemeinsame Übernahme und entfernte Aufgaben](../issues/26-gemeinsame-uebernahme-und-entfernte-aufgaben.md) | 20, 21 | `main/workflows/coordination/` | — |
| jetzt | [28 Ein Ticket-Anspruch für Autopilot und Workflow-Auslöser](../issues/28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md) | — | `shared/workflow/`, `main/app/`, `main/autopilot/`, `main/workflows/triggers/` | — |

## Integrationsregeln

- Der bestehende Bereich `workflow/` bleibt für das Ticket-Board zuständig. `workflows/` kapselt die BPMN-Prozesse. Geometrie und Bedienung teilen sich beide Canvas-Modi. Das Speichern einer normalen Canvas-Datei ändert sich nicht.
- Gemeinsame Schnittstellen für ID, Versionsstand, Layout und Ablehnungsgründe in 01 festlegen. 02 und 03 bleiben vom Prozessmodell unabhängig. Dateien mit gemeinsamem Einstieg wie Kataloge, IPC-Registrierung und Einhängepunkte vor einer Welle auf Überschneidungen prüfen.
- Der erste vollständige Bedienweg reicht von der Bibliothek über Modellierung, Speichern und Wiederöffnen bis zur Simulation. Die Simulation verwendet Testadapter. Wirkungen erfordern eine lokale Freigabe und einen nachweisbaren Abschluss.
- Die Tickets 21, 24 und 25 bleiben bis zur Freigabe der fremden Abhängigkeiten zurückgestellt. Die referenzierten Inbox-V2-Tickets liegen bei der Planung auf `codex/agent-inbox-v2`. Keine parallele Agentenverwaltung aufbauen. 26 setzt zusätzlich eine spätere Infrastrukturentscheidung voraus.
- Vor jeder Übergabe die [Produktprüfung](../prototype/workflows/review.md) und die 45 Dialogzustände beachten. UI-Texte in beiden Katalogen, Fokus nach dem Schließen wiederherstellen, Status als Wort, Rechte und Entscheidungen ohne Vorwahl.
- Je Welle schnelle Prüfungen. Abschließend `npm run check`, Änderungsprüfung gegen den Startcommit, Build und Fake-E2E, unabhängige Prüfung und Nacharbeit. Erst danach erfüllte Kriterien markieren und die Tickets in die Prüfspalte bewegen.
