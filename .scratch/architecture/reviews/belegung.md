# Belegung der Befunde

Stand: 25. Dezember 2026, 12:30 UTC, `pr-369/stand` auf `cb70ecfb9`, `pr-357/stand` auf `a32b6cfaa`. Diese Datei schreibt nur die Review-Sitzung.

- Jeder Befund hat genau eine zuständige Sitzung. Sie steht hier, sobald der Befund verschickt ist; niemand sonst baut daran.
- Gebündelt wird nach Dateien: Wer eine Datei hat, bekommt auch die weiteren Befunde darin.
- Lassen Plan und Ticket mehrere Wege zu, entscheidet die Umbau-Sitzung (beim Rahmen die Rahmen-Sitzung) oder der Nutzer, bevor der Befund verteilt wird. Die Entscheidung steht im Befund.
- Zustand: `offen`, `in Arbeit`, `geliefert` (Branch fertig, nicht gemergt), `gemergt` (noch nicht nachgeprüft), `erledigt` (nachgeprüft). Den Branch meldet die zuständige Sitzung; steht keiner da, ist er mir nicht bekannt.

## Offen: halten den Umbau (P0 und P1)

| Befund | Dateien | Sitzung | Branch | Stand |
| --- | --- | --- | --- | --- |
| AGENT-1 (P0) | `src/main/agents/journal.ts`, `src/shared/agents/world.ts` | Improvement | `pr-369/befunde-agent-journal` | zweite Runde `4b9703fbc` (nicht gepusht), Nachprüfung bei Improvement. Pflichtprobe: viel Offenes, ältere Chats behalten ihre Session |
| AGENT-2 | `src/main/agents/runtime.ts`, `src/main/ipc/plugins/inbox/agent-chats.ts`, `src/main/agent-inbox/delivery-controls.ts` | Improvement | `pr-369/befunde-agent-fenster`, mit AGENT-6, AGENT-N1 und REL-1 | in Arbeit |
| AGENT-3 | `src/main/agents/runtime.ts`, `src/main/ipc/plugins/inbox/agent-chats.ts`, `src/main/agent-inbox/delivery-controls.ts` | Improvement | `pr-369/befunde-agent-pause` | wartet auf `chatStates` und `stop` an `AgentRuntime` (Umbau, REL-4) und auf AGENT-2, 6 |
| Kit-Leser 1, 2, KIT-2 | `src/shared/pull-request-record.ts`, `src/shared/agent-profiles/read.ts`, `src/shared/environment-file/read.ts` | Improvement | `pr-369/befunde-kit-yaml` | `532e50c58` (nicht gepusht), Nachprüfung bei Improvement |
| Kit-Leser 3 | `src/shared/workflows/file.ts`, `src/shared/workflows/bpmn/xml.ts` | Improvement | `pr-369/befunde-kit-xml` | dritte Runde in Arbeit: zweimal weitere langsame Formen gefunden |
| KIT-1 | `src/shared/pull-request-record.ts`, `scripts/project-kit/pull-requests.ts` | Improvement | `pr-369/befunde-kit-akte` | offen, nach `befunde-kit-yaml` |
| REL-3 (P0) | `src/shared/agent-provider.ts`, `src/main/agents/thought.ts` (Eingabe des Turns), `src/main/adapters/studio-tool/host.ts` | Umbau | `pr-369/rel-3` | in Arbeit; von mir nachgestellt auf `cb70ecfb9` |
| REL-4 | `InboxConversation.vue`, `InboxComposer.vue` | Umbau | `pr-369/rel-4` | in Arbeit; am Code bestätigt. Den Stand je Chat liefert `runtime.ts`, dort baut Improvement (AGENT-2, 3) |
| AGENT-6 (P1 wegen E250) | siehe `agent-im-composer.md` | Improvement | `pr-369/befunde-agent-fenster` | in Arbeit |
| REL-9 und REL-53, REL-10 (auch REL-24, 45, 54), REL-48 | Abgleich mit `main`, Typenpaket, Fassung 1.3 | Umbau | Abgleich mit `main` | in Arbeit |
| REL-26, REL-46 | Belege aus der CI: Lauf mit `::1`, Lauf `kern` samt Dauer | Umbau | Prüfstand #2 | offen, braucht den Lauf |
| REL-14 | `specs/baubericht.md` | Umbau | nicht gemeldet | offen |
| STATIK-1, Rest | `src/shared/agents/thought.ts`, `src/shared/agents/world.ts`, Exporte der Agenten-Dateien, `parseRecord` | Improvement | `pr-369/befunde-agent-pause`, eigener Commit; `collect` erst nach REL-3 | in Arbeit; Teil des Umbaus (`1d625b1fe`, `e74ea3394`, `ca6163cff`) nachgeprüft und erledigt |

## Offen: halten den App-Rahmen (P1)

| Befund | Dateien | Sitzung | Branch | Stand |
| --- | --- | --- | --- | --- |
| TICKET-1, TICKET-2 | Ticket 07; Session-Baum, `use-session-tree-drag.ts` | Rahmen | Vorhaben #357 | in Arbeit; TICKET-2 mit dem CI-Lauf auf `cda558bca` |
| TICKET-3, TICKET-4 | `scripts/quality/app-frame/`, `scripts/lib/app-frame.mjs`, `rahmen-liste.test.ts`, `importeure-der-rahmen-stores.test.ts` | Rahmen | Vorhaben #357 | in Arbeit: Zahl je Liste |

## Offen: halten nichts auf (P2)

| Befund | Dateien | Sitzung | Branch | Stand |
| --- | --- | --- | --- | --- |
| AGENT-7 bis AGENT-15, AGENT-N1 | siehe `agent-im-composer.md` | Improvement | `pr-369/befunde-*` | offen; AGENT-N1 mit AGENT-2 |
| Kit-Leser 4 und 5 | `tests/unit/scripts/pr-record-app.test.ts` | Improvement | `pr-369/befunde-kit-akte` | offen |
| KIT-5 bis KIT-7 | `scripts/project-kit/run.ts`, `pull-requests.ts`, `commands/status.ts`, `commands/workflows.ts` | Improvement | `pr-369/befunde-kit-akte` | offen |
| ECS-5 | `src/shared/studio/ecs-objects.ts`, `src/shared/studio/product-definitions.ts` | Improvement | `pr-369/befunde-ecs-laufzeit` | geliefert `da2827e46`, in Nachprüfung |
| ECS-N1, ECS-N2 (Rest von ECS-7) | `docs/howto/ecs-cli-mcp.md`, `docs/breaking-changes.md`, Ticket studio-ecs/35 und ein Folgeticket | Improvement | `pr-369/befunde-ecs-hilfe` (mit REL-50, 51) | in Arbeit |
| SPUR-N1 | `src/shared/workflow/plan-gaps.ts` | Umbau | nicht gemeldet | offen |
| KOPPLUNG-N3 | `src/main/adapters/remote-control/pairing-log.ts`, `src/main/diagnostics/logger.ts` | Improvement | `pr-369/befunde-kopplung-absender` | geliefert `58edd7024`, in Nachprüfung |
| REL-2, 5, 8, 11, 12 | `src/main/app/minimap-agents-parts.ts`, `src/main/agents/`, `src/shared/agents/`, `InboxAgentDetail.vue`, `src/shared/agent-profiles/shipped-agent.ts`, Ticket 71 | Improvement | nach AGENT-1 bis 3 | offen |
| REL-16, 18 bis 23 | `scripts/project-kit/`, `docs/breaking-changes.md` | Improvement | nach `befunde-kit-akte` | offen |
| REL-49 bis 52 | `src/main/app/minimap-cli.ts`, `src/shared/agent-api/cli-face.ts`, `operations/ecs.ts`, Ticket studio-ecs/33 | Improvement | `pr-369/befunde-ecs` oder danach | offen |
| REL-7 | `SidebarInboxList.vue`, `InboxDeliveryDialog.vue`, `InboxJobs.vue` | Umbau | mit REL-4 | in Arbeit |
| REL-27 bis REL-33 | `RemoteControl.vue`, `RemoteDevices.vue`, `NativePopover.vue`, `McpEndpoint.vue`, `src/main/adapters/remote-control/identity.ts` | Rahmen | `pr-369/paket-rel-tueren` | geliefert `719c8f871`, in Nachprüfung |
| REL-36, 39 bis 43 | `src/main/app/workflow-session-delivery.ts`, `src/main/workflows/interactive/index.ts`, `WorkflowSession.vue`, `StudioHandoffStrip.vue`, `StudioHandoffPreview.vue`, `StudioAssignDialog.vue`, `src/main/remote-control/terminal.ts`, `scripts/fixtures/record-prompt-screen.mjs` | Rahmen | `pr-369/paket-rel-terminal` | geliefert `c7e8429a2`, in Nachprüfung |
| REL-13, 15, 25, 34, 35, 37, 47 | `docs/architecture.md`, `docs/howto/`, ADR 0054, `specs/baubericht.md`, Ticket sessions/94 | Umbau | nach dem Abgleich mit `main` | offen |
| REL-1 (E252), REL-6 (E253), REL-17 (E254) | `src/main/agents/journal.ts`, `src/shared/i18n/*/page-context.ts`, `src/shared/i18n/*/agent-messages.ts`, `scripts/project-kit/run.ts` | Improvement | nicht gemeldet | offen; vom Nutzer entschieden |
| MAIN333-2 | Tickets 13, 62 und Plan des Rahmens | Rahmen (Entwurfs-Sitzung, Tickets 12 bis 15) | nicht gemeldet | offen |

**Befunde REL-1 bis REL-54** stammen von der Release-Sitzung (`release-*.md` auf `pr-369/release`), Beleg und Vorschlag stehen dort. REL-3 und REL-4 habe ich selbst bestätigt, die übrigen nicht gegengeprüft. REL-44 ist Teil von STATIK-1. REL-38 ist mit E255 entschieden.

**Frühe Läufe auf dem Prüfstand** hat der Nutzer am 25. Dezember 2026 erlaubt, wo sie nötig sind. Ein solcher Lauf ist kein Urteil „frei“; Haken und Übertrag warten weiter auf null offene P0 und P1.

**Vorsicht bei `src/main/agents/thought.ts`:** Dort bauen Umbau (REL-3) und Improvement (REL-11). REL-3 geht vor.

**Gemeinsame Dateien:** Das Bündel `packages/project-kit/kit.mjs.txt` baut jede Sitzung neu, die Leser oder Befehle ändert. Nach dem letzten dieser Merges baut es die Umbau-Sitzung noch einmal. An `docs/breaking-changes.md` hängt jeder nur seinen Eintrag an. STATIK-1 und AGENT-1 bis 3 liegen in denselben Dateien und gehören darum in eine Hand.

## Erledigt (nachgeprüft)

| Befund | Commit |
| --- | --- |
| Sichere Türen 1 bis 4 | `0ad887390` |
| GERUEST-1 bis GERUEST-3 | `1780e4b0a` |
| KIT-N1 | `26cbbac3e` |
| TYPEN-1, TYPEN-2 | `01813f234`, `b10edfa63` |
| KERN-1 bis KERN-3 | `b64833644`; KERN-3 nicht auf einem Mac |
| GLIEDER-1, GLIEDER-2 | `300bab218` |
| GLIEDER-N1 | `c58a2588e` |
| V1, B1, B2 | `9c4ade255` |
| IMPORTEURE-1, 3 bis 6, NACHARBEIT-1 | `c4d295ffc` |
| IMPORTEURE-2 | `d0f6c1f47` |
| V4 | `b620a65c8` |
| FORMAT-1 | `f7e1724df` |
| TERMINAL-1 bis TERMINAL-5 | `3f5019993` |
| KERN-N1, KERN-N2 | `a7224967b` |
| NACHARBEIT-2, NACHARBEIT-3 | `931bd6965` |
| SPUR-1 bis SPUR-3, KIT-3, KIT-4 | `de3d09fc5` |
| AGENT-4, AGENT-5 | `3e109580a` |
| KOPPLUNG-N1, KOPPLUNG-N2 | `333d473f8` |
| TERMINAL-N1 bis TERMINAL-N3, KERN-N3 | `f8775a86c` |
| ECS-1 bis ECS-4, ECS-6 | `228ab20cb` |
| STATIK-1, Teil des Umbaus | `1d625b1fe`, `e74ea3394`, `ca6163cff`; `quality:static` folgt auf dem gemeinsamen Stand |
| NACHARBEIT-N1, NACHARBEIT-N2 | `6edd5ed01` |
| NACHARBEIT-N3 | `cda558bca` |
| MAIN333-1, MAIN333-3 | `e4616fe17` auf `pr-357/main-333`; ob die Streichung aus Entscheidung 80 nach Ticket 62 gehört, klärt der Entwurf mit dem Nutzer |
