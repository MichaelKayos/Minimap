---
stage: verify
---

# 22: Draft-PR aus dem Entwurf anlegen

**What to build:** „Draft-PR anlegen“ pusht den Branch der Idee und öffnet daraus einen Draft-PR; Repository und Sichtbarkeit stehen davor da.

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 3, 4

**Anforderungen:** A2

## Abnahmekriterien

- [x] Vor dem Antippen stehen Repository und „öffentlich“ oder „privat“ neben dem Knopf; ohne diese Angabe ist er gesperrt.
  - Prüfung: critical · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („nennt Repository und Sichtbarkeit neben dem Knopf“, „bleibt gesperrt, solange die Angabe fehlt“) · c932bac28
- [x] Ein Antippen legt genau einen Draft-PR mit Plan und Tickets an, auch bei doppeltem Antippen oder verlorener Antwort.
  - Prüfung: critical · Test am Hauptprozess mit falschem GitHub · manual
  - Beleg: test · tests/unit/main/git/idea-publish.real-git.test.ts („bleibt bei einem, auch nach verlorener Antwort oder erneutem Auftrag“, „findet nach einem Abbruch zwischen Push und Antwort denselben wieder“) · c932bac28
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („läuft bei doppeltem Antippen einmal und kennt das Ergebnis danach noch“) · c932bac28
- [x] Scheitern Push oder GitHub, stehen Grund und „Erneut versuchen“ da, und der Entwurf bleibt.
  - Prüfung: standard · Unit-Test je Grund · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („zeigt Grund und „Erneut versuchen“, der Entwurf bleibt“) · c932bac28
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („nennt den Grund, bis es gelingt“) · c932bac28
- [x] Spätere Antworten im Gespräch landen als Commits im selben Pull Request.
  - Prüfung: standard · Test am Hauptprozess · manual
  - Beleg: test · tests/unit/main/git/idea-publish.real-git.test.ts („legt spätere Antworten als Commit in denselben und lässt fremden Text stehen“) · c932bac28
  - Beleg: test · tests/unit/main/remote-control/idea.test.ts („führt ihn mit jeder neuen Frage und am Ende nach, auch bei ausgeschalteter Freigabe“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut. Hinaus gehen nur `spec.md` und `issues/*.md` der Idee, auch wenn das Projekt `.scratch/` ignoriert. Ändert der Branch noch andere Dateien, legt Minimap nichts an und nennt den Grund. Verlangt das Projekt Git-Hooks oder Signaturen, bleibt der Commit wie bisher beim Terminal.
- „Genau einer“ hängt nicht an der Antwort: Vor und nach dem Anlegen fragt Minimap GitHub nach dem Pull Request zum Branch der Idee.
- Nachgeführt wird bei jeder neuen Frage und am Ende eines Laufs, auch bei ausgeschalteter Freigabe. In der Beschreibung ändert Minimap nur den Teil zwischen seinen Marken. Ist der Pull Request geschlossen, geht nichts mehr hinaus.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Nichts davon lief gegen echtes GitHub; die Tests stellen es nach.
- Geht nicht in Projekten mit Git-Hooks oder Signaturpflicht und nicht, wenn der Branch mehr als den Entwurf enthält.
