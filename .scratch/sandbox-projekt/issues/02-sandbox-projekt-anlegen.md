---
stage: verify
---

# 02: Sandbox-Projekt anlegen und öffnen

**What to build:** Ein Klick auf „Sandbox-Projekt“ auf der Startseite oder im Ordnerumschalter legt im Sandbox-Ordner einen eingerichteten Projektordner mit Git an, markiert ihn als Sandbox und öffnet ihn.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 2, 4, 5, 6, 15, 22; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Knopf „Sandbox-Projekt“ (EN „Sandbox project“) neben „Ordner öffnen“ auf der Startseite und im Ordnerumschalter; höchstens ein primärer Knopf je Ansicht, „Ordner öffnen“ bleibt es
  - Prüfung: standard · Komponententest findet beide Knöpfe, Texte nur aus dem Katalog `sandbox` (de, en) · studio
  - Beleg: test · StartPage.test.ts, FolderSwitcher.test.ts und E2E sandbox-anlegen; CI grün · 0ac53a834
- [x] Der Ordner entsteht unter dem Sandbox-Ordner des Profils (Windows `%LOCALAPPDATA%\Minimap\Sandboxes\`, macOS `~/Library/Application Support/Minimap/Sandboxes/`, Linux `~/.local/share/minimap/sandboxes/`), Name `sandbox-<6 Zeichen>`, nie im Temp-Ordner des Systems
  - Prüfung: standard · Unit-Test des Pfads je System mit Fake der Plattform; ein Entwicklungsprofil bekommt einen anderen Sandbox-Ordner · manual
  - Beleg: test · default-profile-dirs.test.ts, place.test.ts, sandbox.test.ts (shared); CI grün · 0ac53a834
- [x] Inhalt: dieselben Dateien wie „Projekt einrichten …“ in der Sprache der App, über `src/main/setup/` selbst (kein zweiter Satz Vorlagen, kein eigenes `ENVIRONMENT.md`), dann `git init` und ein erster Commit
  - Prüfung: standard · Test über einen Port-Fake: Dateiliste gleich dem Plan der Einrichtung, `git log` hat genau einen Commit · manual
  - Beleg: test · sandboxes.test.ts „enthält auf %s dieselben Dateien wie ‚Projekt einrichten …‘“, create.real-git.test.ts; CI grün · 0ac53a834
- [x] Markierung `.minimap/sandbox.json` mit `version`, `id`, `createdAt`, `profile` und dem Hash des ersten Commits; gelesen mit einem Valibot-Schema, Ungültiges gilt als keine Sandbox
  - Prüfung: standard · Unit-Test mit gültiger, fehlender und kaputter Markierung · manual
  - Beleg: test · shared/sandbox/sandbox.test.ts „Markierung einer Sandbox“, sandboxes.test.ts „Sandbox erkennen“; CI grün · 0ac53a834
- [x] Angezeigter Name „Sandbox · <Datum> <Uhrzeit>“; das neue Fenster öffnet die Sandbox wie einen Ordner; mehrere Sandboxes nebeneinander gehen
  - Prüfung: standard · E2E-Journey mit Fake-Anbieter: zwei Sandboxes anlegen, beide Fenster zeigen ihren Ordner · manual
  - Beleg: test · E2E sandbox-anlegen „Zwei Sandboxes stehen nebeneinander“; CI grün · 0ac53a834
- [x] Scheitert das Anlegen (kein Git, kein Platz, keine Rechte), bleibt nichts halb liegen, und die Startseite nennt den Grund aus einer geschlossenen Menge
  - Prüfung: review · Test je Grund; Ergebnis statt Ausnahme (`reason`) · manual
  - Beleg: test · sandboxes.test.ts „Anlegen scheitert“, routes/sandbox.test.ts je Grund; CI grün · 0ac53a834
- [x] Nichts unter `~/.claude`, `~/.claude.json`, `~/.codex` oder anderen Daten der Anbieter wird geschrieben (ADR 0028)
  - Prüfung: review · Review des Diffs; Test mit Fake-Home ohne Änderungen dort · manual
  - Beleg: test · create.real-git.test.ts „lässt den Heimatordner unberührt“, sandbox-deletion-parts.test.ts „lässt die Daten der Anbieter unverändert“; CI grün · 0ac53a834

## Comments

- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 1 (cbc1bbe5d bis 539b6f5b8), Prüfung am Ende. Die Journey ist geschrieben und läuft zuerst in der CI. Das Anlegen baut in `.anlegen-<id>`; nach einem Absturz räumt 06 diese Reste auf.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. Einstiegsbudget auf 888300 angehoben. Eine Sandbox bekommt keine persönliche Arbeitskopie (`workspace-<Nutzer>`), sonst wäre jede sofort geändert.
