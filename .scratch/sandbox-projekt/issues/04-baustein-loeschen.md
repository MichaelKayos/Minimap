---
stage: verify
---

# 04: Baustein: ein Sandbox-Projekt sicher löschen

**What to build:** Ein Baustein im Hauptprozess (ohne Oberfläche) löscht eine Sandbox samt Worktrees und Minimaps eigenen Daten zu ihr, nur innerhalb des Sandbox-Ordners, ohne Verknüpfungen zu folgen, und verweigert es, solange ein fremder Prozess darin schreibt.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 4, 7, 8, 12, 13, 24, 25; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ergebnis statt Ausnahme: `deleted` oder ein `reason` aus einer geschlossenen Menge (`not-sandbox`, `outside-root`, `foreign-writer`, `busy`, `failed`); nie eine geworfene Ausnahme
  - Prüfung: standard · Unit-Tests je Grund über Port-Fakes · manual
  - Beleg: test · delete.test.ts, routes/sandbox.test.ts je Grund; CI grün · 0ac53a834
- [x] Löscht nur, was im Sandbox-Ordner des eigenen Profils liegt und eine gültige Markierung trägt
  - Prüfung: critical · Unit-Test mit Ordner ohne Markierung, mit Markierung außerhalb und mit fremdem Profil: nichts gelöscht · manual
  - Beleg: test · delete.test.ts „Löschen nur mit Beleg“; CI grün · 0ac53a834
- [x] Verknüpfungen und Junctions werden entfernt, nie verfolgt; Worktrees `<sandbox>.worktrees/` gehen mit
  - Prüfung: critical · Unit-Test mit Symlink und (unter Windows) Junction auf einen Ordner außerhalb: Ziel bleibt unverändert · manual
  - Beleg: test · delete.test.ts „Verweise“, discard-folder.test.ts; CI grün · 0ac53a834
- [x] Vor dem Löschen stoppt der Baustein nur Sessions, die Minimap selbst gestartet hat; erkennt er einen fremden Schreiber (laufende Session eines Anbieters im Ordner, die Minimap nicht gestartet hat), verweigert er mit `foreign-writer`
  - Prüfung: critical · Test mit Fake eines fremden Prozesses: nichts gelöscht, Grund `foreign-writer` · manual
  - Beleg: test · delete.test.ts „Fremdes hält das Löschen auf, Eigenes endet“, sandbox-deletion-parts.test.ts; CI grün · 0ac53a834
- [x] Erst Umbenennen in `.loeschen-<id>`, dann Löschen; mit Frist (der Aufrufer gibt sie, beim Beenden 10 s), Rest bleibt als `.loeschen-<id>`. Scheitert das Umbenennen (`EBUSY`, `EPERM`), bleibt die Sandbox unverändert, Grund `busy`
  - Prüfung: critical · Test mit langsamem Datei-Fake und mit `EBUSY`: Frist gehalten, nichts halb gelöscht außerhalb von `.loeschen-<id>` · manual
  - Beleg: test · delete.test.ts „Umbenennen und Frist“, remainders.test.ts; CI grün · 0ac53a834
- [x] Verweigert er, schreibt er `notDeleted` mit Grund und Zeit in die Markierung (Schema erweitert, alte Markierungen bleiben gültig)
  - Prüfung: standard · Unit-Test des Schemas · manual
  - Beleg: test · delete.test.ts, shared/sandbox/sandbox.test.ts „nimmt den Grund eines gescheiterten Löschens auf“; CI grün · 0ac53a834
- [x] Mit der Sandbox gehen Minimaps eigene Daten zu ihrem Pfad: Eintrag in `environments.json`, `worktrees.json`, Kostenbuch, Layouts, Markdown-Historie, Workflow-, Studio- und native Session-Dateien
  - Prüfung: review · Test über die Ports der Benutzerdaten: kein Schlüssel des Pfads bleibt · manual
  - Beleg: test · folder-data.test.ts „entfernt jede Spur der Sandbox und ihrer Worktrees“; CI grün · 0ac53a834
- [x] Daten der Anbieter bleiben unberührt; `docs/` nennt, was dort zurückbleibt (Transkripte und Vertrauen bei Claude Code, Sitzungen und Vertrauen bei Codex)
  - Prüfung: review · Test mit Fake-Home: dort keine Änderung; Doku gegen Entscheidung 7 lesen · manual
  - Beleg: test · sandbox-deletion-parts.test.ts „lässt die Daten der Anbieter unverändert“; docs/sandbox-loeschen.md; CI grün · 0ac53a834

## Comments

- 2026-12-20: Aus dem früheren Ticket „Sandbox-Projekte beim Beenden löschen“ geschnitten; die Rückfrage beim Beenden ist jetzt 09 (Entscheidung 25).
- Prüfung von Hand vor dem Schließen: `claude` im eigenen Terminal in einer Sandbox starten, dann löschen lassen: Sandbox bleibt. Unter Windows eine Datei der Sandbox in einem Editor offen halten: Sandbox bleibt.
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 2 (7482c8c89 bis 332def2ec), Prüfung am Ende. Offen bis dahin: echte Verweise unter macOS und Linux, Löschen mit offenem Explorer oder Editor von Hand.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. Grenzen in docs/sandbox-loeschen.md: Codex und Ollama, außerhalb von Minimap gestartet, fallen nicht auf; Editoren und Dev-Server nur unter Windows, wenn sie den Ordner halten. macOS und Linux nicht von Hand geprüft.
