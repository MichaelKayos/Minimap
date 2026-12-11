---
stage: build
---

# 71: Ausstehenden Shell-Start beim Schließen widerrufen

**What to build:** Wird ein Terminal während der asynchronen Prüfung seines Startordners geschlossen, kann die Shell danach ohne sichtbaren Eintrag starten.

**Type:** bug

**Status:** ready-for-agent

Priorität P0. [Bestätigter Plan](../../terminal/research/terminal-session-p0-lebenszyklus.md).

## Was passiert

Wird ein Terminal während der asynchronen Prüfung seines Startordners geschlossen, kann die Shell danach ohne sichtbaren Eintrag starten.

## Was passieren sollte

Schließen der Shell oder Ende des Fensterbereichs widerruft den offenen Start. Schließen nur des Feldes behält die bestehende Bedeutung.

## Schritte zum Nachstellen

Die Ordnerauflösung oder Typprüfung zurückhalten, das Terminal ausdrücklich schließen und die Antwort anschließend freigeben. Die PTY-Spawns beobachten.

## Entwurf

Die Shell-Anmeldung im Main vor dem ersten Warten an Scope, Shell-ID und Versuchsidentität binden. Bestätigtes Ziel und Spawn gehen nur über den vorhandenen Lifecycle-Ausführer. Abbruch verwendet einen internen typisierten Ergebnispfad.

## Abnahmekriterien

- [ ] Ein zunächst fehlschlagender Routentest mit kontrollierter Auflösung belegt nach Close, Reload bzw. Fensterende null Spawns aus dem alten Versuch.
- [ ] Ein späteres Erfolgs- oder Fehlerergebnis bleibt ohne Nebenwirkung. Gleichnamige Shells in einem anderen Fenster und gültige Wiederverbindungen bleiben unabhängig.
- [ ] Der bereits gestartete Fall benutzt die bestehende Schließ- und Prozessbaumsemantik. Das vorhandene Rückfrage- und Feldverhalten bleibt gleich.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P0.2 Nr. 1–3; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 3 (4e298d55), Prüfung am Ende.
