---
stage: verify
---
# 78: Ein Tray für die App

**What to build:** Macht aus dem Tray der Inbox (`InboxTray`, agent-inbox/48) den einen Tray der App, der läuft, solange die App läuft: festes Symbol, Tooltip mit dem Autopilot als Wort, Linksklick zeigt das letzte Fenster, Rechtsklick das Menü nach ADR 0025.

**Type:** task

**Status:** ready-for-agent

Plan: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md).

## Abnahmekriterien

- [x] Port des Trays der App unter `src/main/ports/`, Adapter unter `src/main/adapters/electron/`; die Inbox liefert ihre Einträge zu, ihr eigenes Symbol entfällt.
- [x] Menü: je offenem Ordner „Zeigen“, Autopilot als Wort, Einträge der Inbox wie heute, „Beenden“; Texte aus dem Katalog de und en.
- [x] Kein Symbol mit Farbe oder Zähler, keine Benachrichtigung aus dem Tray.
- [ ] Texte de und en im Katalog; vom Product Owner in der App abgenommen (Prüfspalte).
- [x] Unit-Tests mit einem Ersatz des Ports; bestehende Tests der Inbox grün.

## Comments

Risiko: Verhalten von `Tray` je System (Linksklick unter Linux kommt nicht überall an). Unter macOS und Linux von Hand prüfen, sonst `ready-for-human`.

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits cb4138ce3, edda4fa0b). check:fast gegen origin/main grün (9514 bestanden, 25 übersprungen). Das volle `npm run lint` lief beim Schreiber aus Speichermangel nicht, ESLint nur über die geänderten Dateien. Auslegungen: Autopilot über alle offenen Ordner zu einem Wort zusammengefasst (angehalten vor an vor aus, `autopilotWord` in `src/main/app/tray-parts.ts`); „Minimap öffnen“ fehlt im Menü wie im ADR, unter Linux ohne ankommenden Linksklick und ohne offenen Ordner holt dann nur ein zweiter Start das Fenster; `bringAppToFront` nimmt ohne Fokus das zuletzt fokussierte Fenster; der Tray entsteht bei jedem Start, auch in E2E. Von Hand: Symbol, Tooltip, Links- und Rechtsklick unter Windows, macOS und Linux (GNOME mit und ohne AppIndicator, KDE), „Zeigen“ je Ordner, Notstopp, „Beenden“, Wort des Autopilots.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 1528094db (kommt der Tray später, fragen Inbox und Einstellungen erneut). Offen: Kriterium 4 (Abnahme durch den Product Owner in der App). Von Hand: Tray unter Windows, macOS (Vorlage hell und dunkel), Linux (GNOME mit und ohne AppIndicator, KDE).

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
