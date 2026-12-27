---
stage: verify
---

# 60: Import schreibt Features, Tickets und Epics

**What to build:** Der Hauptprozess liest die gewählte Quelle nur lesend, rechnet den Plan aus 59 und schreibt daraus `spec.md`, Tickets und Epics in den geöffneten Ordner, im Format von `docs/agents/issue-tracker.md` ([Spec](../specs/anforderungen-importieren.md), Entscheidungen 1, 8, 9, 10).

**Type:** task

**Blocked by:** 59

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Quelle darf außerhalb des Ordners liegen; gelesen werden nur `.md`-Dateien ohne `.obsidian/`, `.trash/`, `.git/`, `node_modules/`, und in die Quelle wird nie geschrieben.
  - Prüfung: review · Test zeigt unveränderte Quelle, Lesen über einen Port · manual
  - Beleg: test · tests/unit/main/ipc/routes/workflow-import.test.ts (Quelle Byte für Byte unverändert), markdown-source conformance, import-overlap.test.ts · ff7d7d2fc
- [x] Jede `spec.md` und jedes Ticket hat das Format aus Entscheidung 8: Trackerzeilen, `imported_from` und `source_id` in der Frontmatter, `## Akzeptanzkriterien` als `## Abnahmekriterien`, die übrige Frontmatter unter `## Herkunft`.
  - Prüfung: standard · Board liest die importierte Fixture mit allen Tickets, Status und Kriterien · manual
  - Beleg: test · render.test.ts mit readTicket/featureInfo; Probelauf: 567 Tickets, Status und 1384 Kriterien richtig gelesen · ff7d7d2fc
- [x] Epics landen in der Workflow-Konfiguration (Repo-Datei, wenn vorhanden, sonst lokal) und Features tragen `epic:`; vorhandene Epics werden wiederverwendet.
  - Prüfung: standard · Unit-Test mit und ohne `.minimap/workflow.json` · manual
  - Beleg: test · workflow-import.test.ts (Repo-Konfiguration, MAX_EPICS), plan.test.ts (Wiederverwendung) · ff7d7d2fc
- [x] Geschrieben wird nur über `environmentFiles` und nur neue Dateien; eine gescheiterte Datei bricht nicht ab und steht im Ergebnis mit Grund aus einer geschlossenen Menge.
  - Prüfung: standard · Test mit Ersatz-Port, der eine Datei verweigert · manual
  - Beleg: test · tests/unit/main/workflow/requirements-import.test.ts (verweigerte Datei bricht nicht ab) · ff7d7d2fc
- [x] Ein zweiter Import derselben Quelle legt nichts doppelt an.
  - Prüfung: standard · Test zweimal importiert · manual
  - Beleg: test · requirements-import.test.ts, existing.test.ts, requirements-import.links.test.ts (zweimal importiert) · ff7d7d2fc
- [x] `docs/agents/issue-tracker.md` nennt `imported_from` und `source_id` unter den Feldern, die das Board verwaltet; `GLOSSARY.md` hat einen Eintrag **Import** (Anforderungen).
  - Prüfung: review · Doku gelesen · manual
  - Beleg: manuell · docs/agents/issue-tracker.md (Imported requirements, imported_from, source_id) und GLOSSARY.md (Import) gelesen

## Comments

- 19.12.2026: gebaut in Welle 2 (35270107b … f6f863f7b), Review-Funde behoben (aufgelöste Überschneidung, Bestand vollständig, busy je Umgebung, release). Prüfung: `npm run check:fast` (nur bekannte Last-Flakes und EPERM in extension-trust), `npm run quality:change` Exit 0, CI grün in PR #122 (Lauf 50436480510, ff7d7d2fc). Von Hand prüfen: Import eines echten Vaults im Dialog, Teil-Import und erneuter Import.
