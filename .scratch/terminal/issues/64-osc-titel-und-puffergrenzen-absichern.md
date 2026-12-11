---
stage: build
---

# 64: Geteilte Shell-Titel und Puffergrenzen erhalten

**What to build:** Ein über mehrere Chunks gelieferter OSC-Titel kann beim Neuladen verloren gehen, wenn die Titelfolge inzwischen aus dem Replay-Puffer gefallen ist.

**Type:** bug

**Status:** ready-for-agent

Priorität P1. [Bestätigter Plan](../../terminal/research/terminal-session-p1-bedienung.md).

## Was passiert

Ein über mehrere Chunks gelieferter OSC-Titel kann beim Neuladen verloren gehen, wenn die Titelfolge inzwischen aus dem Replay-Puffer gefallen ist.

## Was passieren sollte

Der letzte vollständige Titel bleibt innerhalb des bestehenden Reload-Vertrags erhalten. Gekürzter Replay-Text beginnt an einer geeigneten Grenze.

## Schritte zum Nachstellen

OSC-Titel in zwei Chunks senden, den bisherigen Titel sowie die neue Titelfolge aus dem Replay-Puffer verdrängen und die gespeicherten Titelmetadaten lesen.

## Entwurf

Titel in `shell-replay.ts` inkrementell vor der Pufferkürzung ermitteln. Die bestehenden Speicher- und Zeitgrenzen beibehalten. Unvollständige oder übergroße Titel begrenzt verarbeiten.

## Abnahmekriterien

- [ ] Ein zunächst fehlschlagender Test prüft geteilte Titel mit BEL und ST, mehrere Titel, Eviction und eine einzelne überlange Zeile.
- [ ] Das Abschneiden hinterlässt keine geteilte UTF-16-Einheit und behandelt unvollständige Terminalfolgen an der Puffergrenze sicher.
- [ ] Der bestehende Titel und die vorhandene Benennung im Baum und Feld bleiben bei regulärer Ausgabe gleich.

## Comments

- 2026-12-11, aus dem bestätigten Grilling zur technischen Terminal- und Session-Integration. Die bestehende Oberfläche ist der Abnahmestand.

- 2026-12-11, Triage im Integrations-Worktree: Entscheidung P1.1 Nr. 1; Abnahmekriterien geprüft. Abhängigkeiten innerhalb dieses Laufs werden vor dem jeweiligen Schreibauftrag integriert.

- 2026-12-11, gebaut in Welle 2 (e5ecb95b), Prüfung am Ende.
