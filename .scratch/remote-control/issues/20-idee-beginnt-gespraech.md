---
stage: verify
---

# 20: Eine Idee beginnt ein Gespräch im eigenen Worktree

**What to build:** Die Handyseite öffnet mit „Was soll entstehen?“. Aus einem Satz und einem Projekt entsteht ein Branch mit eigenem Worktree und ein Gespräch darin.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 2, 4, 5, 10, 11

**Anforderungen:** A1

## Abnahmekriterien

- [x] Der Reiter Idee ist die Startseite und listet Ideen, bis sie übergeben sind, mit Status als Wort und offener Frage.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („zeigt Ideen mit Frage und Status als Wort, die übrigen Sessions im eigenen Reiter“) · c932bac28
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („gilt in der Liste als übergeben, sobald ein Autopilot ihn hat“) · c932bac28
- [x] Absenden legt einen neuen Branch und Worktree vom Hauptbranch des gewählten Projekts an; der Hauptordner bleibt unverändert.
  - Prüfung: critical · Test am Hauptprozess mit echtem Git-Repository · manual
  - Beleg: test · tests/unit/main/git/idea-worktree.real-git.test.ts („beginnt beim Hauptbranch und lässt den Hauptordner, wie er ist“) · c932bac28
- [x] In diesem Gespräch schreibt der Agent nur im Worktree ohne Rückfrage; Pfade außerhalb, auch über Verweise, und Befehle fragen.
  - Prüfung: critical · Test der Regel mit Pfaden außerhalb und Symlinks · manual
  - Beleg: test · tests/unit/main/sessions/native-idea.platform.test.ts („schreibt vorhandene und neue Dateien im eigenen Worktree“, „nie außerhalb, auch nicht über einen Verweis oder mit einer erlaubten Datei daneben“) · c932bac28
- [x] Der Ablauf funktioniert in einem Projekt ohne Skills von Minimap.
  - Prüfung: standard · Test mit leerem Repository · manual
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („bekommt einen eigenen Worktree und den Ablauf, zeigt aber nur die Worte des Nutzers“) · c932bac28
- [x] Ohne das Recht „Sessions starten“ lehnt der Rechner ab; das Handy zeigt den Weg zu den Rechten.
  - Prüfung: critical · Test am Hauptprozess · manual
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („beginnt nicht ohne das Recht und nicht nur lesend“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („zeigt ohne das Recht den Weg zu den Rechten“) · c932bac28
- [x] Scheitert das Anlegen, bleibt der Text stehen und der Grund steht da.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („behält den Text, wenn das Anlegen scheitert, und nennt den Grund“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut. Strenger als das Kriterium zum Schreiben: Pfade außerhalb des Worktrees lehnen die Anbieter schon ab, statt zu fragen; Einstellungen von Git und Agenten (`.git`, `.claude`, `.codex`, `.mcp.json`) gelten nie als erlaubt.
- Die Angabe zur Idee steht am gespeicherten Chat (`idea`). Eine ältere Fassung von Minimap liest einen solchen Verlauf nicht.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Ein Gespräch mit einem echten Anbieter ist ungeprüft.
- Nach ihrem Ende geht eine Idee nur mit dem Recht „Sessions starten“ weiter.
