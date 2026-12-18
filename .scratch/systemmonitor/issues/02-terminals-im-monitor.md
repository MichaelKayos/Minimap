---
stage: verify
---
# 02: Terminals im Monitor

**What to build:** Zeigt je Ordner und Terminal die Prozesse aus `tree()` (Shells, `claude attach`, direkte Terminals und ihre Kinder) mit CPU, Speicher und Art, und „Zeigen“, das zum Terminal oder Fenster springt.

**Type:** task

**Blocked by:** 01, terminal/74

**Status:** ready-for-agent

Plan: [spec.md](../spec.md).

## Abnahmekriterien

- [x] Eine Abfrage von `tree()` für alle Terminals je Takt (Leistungsvertrag).
- [x] „Zeigen“ öffnet das Fenster (auch aus dem Tray) und das Feld des Terminals über `navigate`; keine Aktion beendet einen Prozess.
- [x] Unter Windows ohne terminal/75: Terminals mit Prozessen, Werte als „nicht verfügbar“ (Wort).

## Comments

2026-12-16: Gebaut in Welle 2, Prüfung am Ende (Commits 6345dcbfb, 3771afaea, fd22e1397). check:fast gegen origin/main grün (11951 bestanden, 25 übersprungen), damit auch der Fix für app-rahmen/79. Live-Prüfung steht aus. Auslegungen: Ordner ist die Umgebung des Fensters, Fenster ohne Umgebung in der Gruppe „Ohne Ordner“ zuletzt; Wort „Start-Terminal“ für die Art `start`; Befehlszeilen auf 1000 Zeichen gekürzt; endende und beendete Terminals fehlen. Offen: `tree()` nennt nur die Prozesse unter dem Terminal, nicht es selbst; bei „Agent direkt“ fehlen damit CPU und Speicher des Agenten (Folgeticket am PTY-Port denkbar). Mehrere Fenster mit sichtbarem Monitor fragen je Takt je Fenster; unter Unix fängt die gemeinsame `ps`-Antwort (1 s) das meist ab.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: c6fe35c95 (frisches `ps`), de24fe1c7. Von Hand: Terminals im Monitor und „Zeigen“ (auch aus dem Tray) live; nicht live gesehen („Kein Terminal offen.“ wurde live gesehen).

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
