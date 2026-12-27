# Inventar der Persistenzzugriffe

Stand 21. Dezember 2026 nach der Trennung der Profilzugriffe. [Plan und Tickets](persistenz.md). Erfasst sind Produktionszugriffe unter src, einschließlich Daten außerhalb des Profilordners. Testdaten, Build-Artefakte und die Implementierung fremder Programme liegen außerhalb der Erhebung.

## Profil mit festen Namen

Die Tabelle ordnet die ursprünglich erfassten 38 Einträge aus [APP_FILES](../../../src/main/ports/app-data.ts) ihren direkten Verwendungsorten zu. Ein Link kann auch eine reine Lese- oder Typreferenz sein. Die zusätzliche Nutzung durch die Migrationsprobe steht separat unten. Die Zahlen sind Tickets im Bereich architecture.

| Datei | JSON-Adapter | Zuständigkeit |
| --- | --- | --- |
| `settings.json` | [settings](../../../src/main/adapters/app-data/settings.ts) | Einstellungen · 147 |
| `environments.json` | [recents](../../../src/main/adapters/app-data/recents.ts) | Verlauf · 148 |
| `recent-items.json` | [recents](../../../src/main/adapters/app-data/recents.ts) | Verlauf · 148 |
| `window-state.json` | [window-profile](../../../src/main/adapters/app-data/window-profile.ts) | Fenster · 149 |
| `layouts.json` | [window-profile](../../../src/main/adapters/app-data/window-profile.ts) | Fenster · 149 |
| `workspace-library.json` | [workspace-library](../../../src/main/adapters/app-data/workspace-library.ts) | Fenster · 149 |
| `browser-tabs.json` | [window-profile](../../../src/main/adapters/app-data/window-profile.ts) | Fenster · 149 |
| `new-session.json` | [session-choices](../../../src/main/adapters/app-data/session-choices.ts) | Sitzungsvorgaben · 150 |
| `automatic-sessions.json` | [automatic-sessions](../../../src/main/adapters/app-data/automatic-sessions.ts) | Sitzungsvorgaben · 150 |
| `native-automations.json` | [automation-store](../../../src/main/adapters/app-data/automation-store.ts) | Sitzungsvorgaben · 150 |
| `provider-settings.json` | [provider-profile](../../../src/main/adapters/app-data/provider-profile.ts) | Anbieter · 151 |
| `provider-policy.json` | [provider-profile](../../../src/main/adapters/app-data/provider-profile.ts) | Anbieter · 151 |
| `started-from.json` | [started-from](../../../src/main/adapters/app-data/started-from.ts) | Sessionherkunft · 152 |
| `direct-aliases.json` | [direct-bindings](../../../src/main/adapters/app-data/direct-bindings.ts) | Sessionherkunft · 152 |
| `native-sessions.json` | [native-history](../../../src/main/adapters/app-data/native-history.ts) | Nativverlauf · 153 |
| `pull-request-watch.json` | [pull-request-watch](../../../src/main/adapters/app-data/pull-request-watch.ts) | Pull Requests · workflows/71 |
| `worktrees.json` | [worktree-profile](../../../src/main/adapters/app-data/worktree-profile.ts) | Worktrees · 156 |
| `worktree-setup.json` | [worktree-profile](../../../src/main/adapters/app-data/worktree-profile.ts) | Worktrees · 156 |
| `workflow.json` | [board-config](../../../src/main/adapters/app-data/board-config.ts) | Board · 157 |
| `workflow-workspaces.json` | [workflow-profile](../../../src/main/adapters/app-data/workflow-profile.ts) | Abläufe · 158 |
| `workflow-policy.json` | [workflow-profile](../../../src/main/adapters/app-data/workflow-profile.ts) | Abläufe · 158 |
| `workflow-runs.json` | [workflow-profile](../../../src/main/adapters/app-data/workflow-profile.ts) | Abläufe · 158 |
| `workflow-triggers.json` | [workflow-profile](../../../src/main/adapters/app-data/workflow-profile.ts) | Abläufe · 158 |
| `autopilot.json` | [autopilot-store](../../../src/main/adapters/app-data/autopilot-store.ts) | Autopilot · 159 |
| `autopilot-runs.json` | [runs-store](../../../src/main/adapters/app-data/runs-store.ts) | Autopilot · 159 |
| `markdown-drafts.json` | [markdown-drafts](../../../src/main/adapters/app-data/markdown-drafts.ts) | Editor · 160 |
| `review-completions.json` | [editor-profile](../../../src/main/adapters/app-data/editor-profile.ts) | Editor · 160 |
| `inbox-deferrals.json` | [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts) | Inbox · 161 |
| `inbox-background.json` | [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts) | Inbox · 161 |
| `inbox-view.json` | [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts) | Inbox · 161 |
| `inbox-templates.json` | [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts) | Inbox · 161 |
| `inbox-drafts.json` | [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts) | Inbox · 161 |
| `studio.json` | [assignments](../../../src/main/adapters/app-data/assignments.ts) | Studio · 163 |
| `studio-handoffs.json` | [handoff-journal](../../../src/main/adapters/app-data/handoff-journal.ts) | Studio · 163 |
| `studio-tool.json` | [studio-profile](../../../src/main/adapters/app-data/studio-profile.ts) | Studio · 163 |
| `persona-evidence.json` | [research-profile](../../../src/main/adapters/app-data/research-profile.ts) | Forschung · 164 |
| `persona-drafts.json` | [research-profile](../../../src/main/adapters/app-data/research-profile.ts) | Forschung · 164 |
| `studio-interviews.json` | [research-profile](../../../src/main/adapters/app-data/research-profile.ts) | Forschung · 164 |
| `research-pool.json` | [research-profile](../../../src/main/adapters/app-data/research-profile.ts) | Forschung · 164 |

## Zusätzliche Bestände aus main

Beim Abgleich mit main kamen 17 weitere feste Dateien hinzu. Auch sie werden über fachliche Ports bereitgestellt. Die App öffnet einmal [Profile](../../../src/main/ports/profile.ts). Der Zwischenstand mit einem weiteren Dateizugang wurde entfernt. Damit sind alle 55 festen Bestände zugeordnet.

| Datei | JSON-Adapter |
| --- | --- |
| `review-history.json` | [review-history](../../../src/main/adapters/app-data/review-history.ts) |
| `review-history-off.json` | [review-history](../../../src/main/adapters/app-data/review-history.ts) |
| `review-times.json` | [review-profile](../../../src/main/adapters/app-data/review-profile.ts) |
| `workflow-assignments.json` | [assignments-review](../../../src/main/adapters/app-data/assignments-review.ts) |
| `independent-reviews.json` | [independent-store](../../../src/main/adapters/app-data/independent-store.ts) |
| `review-chat-links.json` | [review-profile](../../../src/main/adapters/app-data/review-profile.ts) |
| `point-evidence.json` | [review-profile](../../../src/main/adapters/app-data/review-profile.ts) |
| `workflow-review-notes.json` | [review-documents](../../../src/main/adapters/app-data/review-documents.ts) |
| `epic-sessions.json` | [epic-sessions](../../../src/main/adapters/app-data/epic-sessions.ts) |
| `prices.json` | [cost-profile](../../../src/main/adapters/app-data/cost-profile.ts) |
| `machine-label.json` | [cost-profile](../../../src/main/adapters/app-data/cost-profile.ts) |
| `right-sidebar.json` | [right-sidebar-store](../../../src/main/adapters/app-data/right-sidebar-store.ts) |
| `extra-choices.json` | [extra-choices](../../../src/main/adapters/app-data/extra-choices.ts) |
| `file-reviews.json` | [file-review](../../../src/main/adapters/app-data/file-review.ts) |
| `extension-trust.json` | [extension-profile](../../../src/main/adapters/app-data/extension-profile.ts) |
| `extension-tools.json` | [extension-profile](../../../src/main/adapters/app-data/extension-profile.ts) |
| `extension-development.json` | [extension-profile](../../../src/main/adapters/app-data/extension-profile.ts) |

Nachtrag vom 23. Dezember 2026, in den Zahlen oben nicht enthalten:

| Datei | JSON-Adapter |
| --- | --- |
| `autopilot-decisions.json` | [decision-store](../../../src/main/adapters/app-data/decision-store.ts) |
| `autopilot-run-counts.json` | [run-counts](../../../src/main/adapters/app-data/run-counts.ts) (laufgrenzen/04) |

Das Kostenbuch je Umgebung gehört zum [Kostenport](../../../src/main/ports/cost-profile.ts). Nur [cost-book-file](../../../src/main/adapters/app-data/cost-book-file.ts) bildet aus dem plattformspezifischen Ordnerschlüssel den dynamischen Dateinamen. Die beiden Familien für Einstellungen und Daten je Erweiterung liegen im [Erweiterungsadapter](../../../src/main/adapters/app-data/extension-profile.ts). Die projektbezogenen Einstellungen der Erweiterung bleiben getrennt im Projekt.

Arbeitsstände und Ereignisjournal haben eigene Ports. Die SQLite-Probe im Folgenden betrifft ausschließlich den nativen Session-Verlauf. Die vom fensterlosen Autopilot mit der Desktop-App gemeinsam verwendeten Bestände behalten ihre prozessübergreifende Sperre im JSON-Adapter.

## Dynamische Bestände

Die vier Inbox-Familien verwaltet der [inbox-profile](../../../src/main/adapters/app-data/inbox-profile.ts)-Adapter. Die folgenden Verweise führen zu den jeweiligen Aufrufern.

| Muster | Lesen und Schreiben unter src/main | Ticket |
| --- | --- | --- |
| `markdown-history/<Ordner>/index.json` | [markdown-history](../../../src/main/adapters/app-data/markdown-history.ts) prüft und aktualisiert den Index | 160 |
| `markdown-history/<Ordner>/v-<ID>.json` | Dasselbe Modul liest und schreibt Versionen. removeHistoryVersion begrenzt das Löschen auf passende Pfade | 160 |
| `inbox-access-<ID>.json` | [access](../../../src/main/agent-inbox/access.ts) lädt geprüft und schreibt je ID | 162 |
| `inbox-roles-<ID>.json` | [role-authority](../../../src/main/agent-inbox/role-authority.ts) liest und ändert die Rollen | 162 |
| `inbox-setup-<ID>.json` | [project-setup](../../../src/main/agent-inbox/project-setup.ts) verwaltet die Einrichtung | 162 |
| `inbox-history-<Token>.json` | [exchange](../../../src/main/agent-inbox/exchange.ts) prüft vor und nach dem Anlegen der Importsicherung | 162 |

Was davon mit einer gelöschten Sandbox verschwindet, als Änderung zählt und beim Behalten mitzieht, steht je Datei in [folder-rules](../../../src/main/adapters/app-data/folder-rules.ts), die Ausnahmen in [sandbox-loeschen](../../../docs/sandbox-loeschen.md) (sandbox-projekt/04).

## Zugriffswege und Risiken

[host-parts](../../../src/main/app/host-parts.ts) erstellt die [JSON-Umsetzungen](../../../src/main/adapters/app-data/profile.ts) über [AppParts.profile](../../../src/main/app/app-parts.ts). [compose](../../../src/main/app/compose.ts) verteilt die fachlichen Ports. Der separate Inbox-Einstieg verwendet denselben Adapter. Der folgende Vergleich hält die Zugriffsformen vor der Umstellung fest.

| Bisheriges Muster | Beispiele und Risiko |
| --- | --- |
| read und setKey | Einstellungen, neue Session, Board, Worktrees. Die Änderung eines Schlüssels muss andere Schlüssel erhalten. read kann bei E/A-Fehlern werfen. |
| read und update | Fensterzustand, Browser-Tabs, letzte Umgebungen, Autopilot und Studio-Zuordnungen. Die synchrone Änderung ohne Unterbrechung im Prozess darf beim Umbau nicht auseinanderfallen. |
| readChecked und setKey | Anbieter, direkte Aliase und Inbox-Zugriff. Fehlende Daten und verweigerte Zugriffe getrennt behandeln. |
| readChecked und update | Native Sessions, Layout, Bibliothek, Workflow-Läufe und Forschung. Ein zuvor geladener Gesamtstand kann zwischenzeitliche Änderungen verdecken. |
| inspect | Markdown-Entwürfe, Review und Historie. Unverfügbarkeit darf keine leere Ausgangslage vortäuschen. |

[app-data/index](../../../src/main/adapters/app-data/index.ts) entfernt die äußere Version, kennt das alte Listenformat von environments und schützt vor dem Überschreiben neuerer Fassungen. Ein ausgelassenes Schreiben kann für den Aufrufer wie ein Erfolg aussehen. Beschädigte Dateien werden vor dem Ersetzen gesichert oder bei preserve unangetastet gelassen. [json-file](../../../src/main/adapters/app-data/json-file.ts) schreibt über einen temporären Entwurf. Das garantiert keine gemeinsame Transaktion über mehrere Dateien.

## Session-Register und Import

- [NativeHistory](../../../src/main/ports/native-history.ts) lädt und ersetzt den Gesamtbestand. Der JSON-Adapter prüft die gespeicherten Einträge. [native-store](../../../src/main/sessions/native-store.ts) behandelt die Wiederaufnahme nach einem Abbruch.
- [migration-source](../../../src/main/adapters/app-data/migration-source.ts) prüft native-sessions, started-from, layouts, new-session und workflow sowie lokale Vorlagen unter templates. Die Probe prüft im temporären Profil zusätzlich claude-evidence.json. Weitere Profilbestände wie direct-aliases sind dadurch nicht automatisch gesichert. Der [Migrationsplan](../../../src/main/sessions/migration-plan.ts) erhält geprüfte Einträge und Beziehungen.
- [qualify-session-storage](../../../src/main/app/qualify-session-storage.ts) wählt die Umsetzung. [session-migration](../../../src/main/app/session-migration.ts) koordiniert über [SessionMigration](../../../src/main/ports/session-migration.ts) Sperre, Sicherung, Rücksicherungsprobe, Zwischenbestand, Vergleich und Veröffentlichung. Der SQLite-Adapter verwaltet sessions.sqlite, session-migration.lock und session-backup-Ordner samt Prüfsumme, Kopie und staging.
- [SQLite-Worker](../../../src/main/adapters/sqlite/worker.ts) verwaltet sessions, aliases, relations, events, payload, cache und migration. [Der Client](../../../src/main/adapters/sqlite/index.ts) reiht Aufträge ein. Das Register hat bereits einen [Speicherersatz](../../../tests/fakes/session-storage.ts). 154–155 prüfen die verbleibende Trennung und die tatsächlich gemeinsame Semantik.

## Bewusst eigenständige Zugriffe

| Daten | Zugang unter src/main und Behandlung |
| --- | --- |
| Geteilte Projektinhalte | workflow/repo-config, workflow/follow, ipc/routes/setup, studio/personas, Explorer und Board arbeiten über Dateiports mit Projektdateien, Markdown, lokaler Vorlagenablage und .minimap/workflow.json. Externe Änderungen und Versionsverwaltung bleiben sichtbar. |
| Inbox | adapters/app-data/inbox-journal hängt Einträge an und sichert Archive. inbox-host und inbox-identity halten Transport und Schlüsselübergabe getrennt von den vier dynamischen JSON-Familien. |
| Studio | adapters/app-data/studio-captures verwaltet Aufnahmen. adapters/studio-tool/host verwaltet Werkzeugdateien. Die JSON-Verweise gehören zu 163–164. |
| Zugangsdaten und Besitz | adapters/codex/credentials speichert registration.bin verschlüsselt. WorkflowCipher wird in host-parts verdrahtet. adapters/checkout-owners und adapters/codex/thread-owner verwalten Schreibbesitz. Eine Datenbankzeile ersetzt diese Sperren nicht. |
| Anbieter und Git | Fremde Gesprächsverläufe und Einstellungen bleiben hinter den Anbieteradaptern. adapters/git-cli/native-index arbeitet am Git-Index. Keine Übernahme fremder Originale in den Profilspeicher. |
| Betrieb | diagnostics/logger und adapters/electron/diagnostics verwalten Protokolle und Diagnoseartefakte mit eigenem Lebenszyklus. |
| Browser | Im untersuchten src-Bestand keine Nutzung von localStorage, sessionStorage oder IndexedDB als App-Speicher. studio/ideation erwähnt sie in einer Prüfung. Die Gastpartitionen bleiben flüchtig, die Tab-Auswahl liegt im Profil. |

## Nachführen

Für neue Bestände die Deklarationen von APP_FILES und AppFile mit ihren Referenzen abgleichen. Zusätzlich nach AppData, Dateinamen aus Vorlagen, appFiles.file, node:sqlite, Dateischreiboperationen und Browser-Speichern suchen. Reine JSON-Serialisierung für Nachrichten ist kein Persistenzzugriff. Die Tabelle erfasst die direkten Referenzen und zentrale Vermittler, keinen vollständigen Aufrufgraphen. Die [Grenzprüfung](../../../tests/lint/profilzugriffe.test.ts) erfasst direkte Profilzugriffe in Fachmodulen und IPC. Für die ursprüngliche Ausgangsliste gibt es keine verbleibenden Ausnahmen in den Fachmodulen.
