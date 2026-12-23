# 67: Abgebrochene Vertrauensfrage beim Start endet als ungewisser Start

**What to build:** Bricht der Nutzer beim Start einer Terminal-Session die Vertrauensfrage von Claude Code („Trust this folder?“) mit Esc ab, meldet die App heute `unclear-start` und hält die Arbeitskopie vorsorglich belegt, bis die App neu startet. Richtig wäre „Ordner nicht vertraut“ (`workspace-trust`) ohne Sperre, damit ein neuer Start gleich möglich ist. Gefunden bei der Prüfung mit der echten CLI in agent-driven-interactions/05 (Kommentar „Gefundener Fehler 3“); besteht auch auf `main`.

**Type:** bug

**Blocked by:**

**Status:** needs-triage

## Befund

- `backgroundFailure` (`src/shared/claude/claude-cli.ts`) liefert bei Exit 0 immer `unclear-start`; „Workspace not trusted.“ wird nur bei einem Exit ungleich 0 erkannt. Exitcode und Ausgabe des abgebrochenen Laufs sind noch nicht gemessen.
- Laut Prozessliste startete `claude --bg …` dabei zweimal: aus dem Hauptprozess und aus dem Terminal-Dienst. Klären, ob das der Startweg ist (Anzeige im Terminal) oder ein zweiter Lauf; zwei schreibende Prozesse in einer Session dürfen nicht entstehen.
- Ein Start, dessen Terminal die App selbst schließt, endet ebenfalls `unclear-start`; danach meldet ein neuer Start im selben Ordner „Ordner gerade belegt“ bis zum Neustart der App.

## Abnahmekriterien

- [ ] Esc in der Vertrauensfrage endet als „Ordner nicht vertraut“ mit Wort in der Oberfläche; der Ordner ist danach nicht belegt, ein neuer Start geht sofort.
- [ ] Ein wirklich ungewisser Start bleibt `unclear-start` mit Sperre; der Unterschied ist an der Ausgabe von Claude Code festgemacht und mit aufgezeichneten Ausgaben getestet (kein echtes Konto im Test).
- [ ] Geklärt und belegt, ob beim Start zwei `claude`-Prozesse für eine Session laufen; falls ja, behoben.

## Comments

- 2026-12-21: Angelegt aus agent-driven-interactions/05 (Prüfung mit der echten CLI), außerhalb des Inkrements.
