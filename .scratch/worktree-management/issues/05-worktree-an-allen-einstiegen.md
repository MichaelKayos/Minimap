---
stage: verify
---

# 05: Worktree an allen Einstiegen, Vorauswahl und Voreinstellung

**What to build:** Der Worktree-Schalter gibt es an Ticket, Feature, freier Session, „Mit Optionen…“ und Alt+Klick; ein vorhandener Worktree des Tickets oder Features ist vorausgewählt, und je Ordner lassen sich Voreinstellung und Ort festlegen.

**Type:** task

**Blocked by:** 04, 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Besitzer“ und „Start“.

## Abnahmekriterien

- [x] Schalter an jedem Einstieg: „Neue Session“ im Raster, „▶ Neue Session“ im Feature, die Ticket-Details neben „▶ Ticket bearbeiten“ (nicht die Ticket-Karte), „Mit Optionen…“ und Alt+Klick; Vorlagen legen den Worktree nicht fest.
- [x] Vorauswahl: Worktree des Tickets, sonst der des Features, sonst ein neuer (wenn die Voreinstellung an ist), sonst keiner; im Dialog änderbar auf anderen vorhandenen, neuen oder keinen.
- [x] Im Dialog „Workflow konfigurieren“ je Ordner: Voreinstellung (ab Werk aus) und Ort der Worktrees.
- [x] Läuft im gewählten Worktree schon eine Session, fragt Minimap „Zur Session wechseln“ / „Trotzdem hier starten“ / „Neuen Worktree“.
- [x] Unit-Tests für die Vorauswahl und die Rückfrage-Bedingung.

## Comments

**2026-12-10:** Entschieden (Spec Q33): Der Branch eines Feature-Worktrees heißt `minimap/<feature>/feature`, nicht `minimap/<feature>` (Konflikt der Ref-Namen in Git, gefunden in 04). Namensbildung und Besitzer aus dem Branch-Namen (`src/shared/git/new-worktree.ts`, `ownerOfBranch` in `src/shared/git/worktrees.ts`) passt 05 an.

**2026-12-10:** Gebaut in Welle 2 (Commits `8e8142f7`..`93a3309d`), Prüfung am Ende. Der Schalter sagt bei jedem Grund „Kein Git“; Feature- und Einrichtungs-Sessions starten weiter im Hauptordner.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
