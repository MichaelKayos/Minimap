---
stage: build
---

# 63: Cursorfilter an Streamgrenzen absichern

**What to build:** Ein verzögertes Cursorereignis kann zwischen Chunks einer Terminal-Steuerfolge oder eines geteilten Zeichens eingefügt werden.

**Type:** bug

**Status:** ready-for-agent

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Was passiert

Ein verzögertes Cursorereignis kann zwischen Chunks einer Terminal-Steuerfolge oder eines geteilten Zeichens eingefügt werden.

## Was passieren sollte

Die bestehende Cursorbehandlung verändert nur vollständig und sicher erkennbare Grenzen. Für unbekannte oder unvollständige Fälle bleibt die Originalausgabe gültig.

## Schritte zum Nachstellen

Mit Fake-Uhr Cursor-Aus verzögern, eine Farbfolge in zwei Stücke teilen und zwischen ihnen den Timer auslösen.

## Entwurf

Die Korrektur im bestehenden Ausgabe-Modul halten. Vollständige Codepunkte aus dem PTY-Port garantieren keine vollständigen VT-Folgen. Synthetisch geteilte UTF-16-Paare und die Replay-Kürzung bleiben zusätzliche Robustheitsfälle.

## Abnahmekriterien

- [ ] Ein zunächst fehlschlagender Test belegt den Timer zwischen zwei Stücken. Aufteilung an jeder Grenze und zusammenhängende Eingabe liefern dieselbe nutzbare Anzeige.
- [ ] Unbekannte oder abgebrochene Steuerfolgen werden transparent behandelt. Timer und Abonnements enden mit der Ausgabequelle.
- [ ] Farbige Ausgabe und der bestehende Cursor-Eindruck bleiben bei regulärem Output im Fake-E2E unverändert.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.1 Nr. 1; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 1 (`b5ad2287`), Prüfung am Ende.
