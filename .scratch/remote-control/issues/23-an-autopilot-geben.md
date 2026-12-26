---
stage: verify
---

# 23: An den Autopiloten geben und zurücknehmen

**What to build:** „An Autopilot geben“ setzt das Label `autopilot` am Draft-PR; solange kein Rechner angefangen hat, nimmt „Zurücknehmen“ es wieder weg.

**Type:** task

**Blocked by:** 19, 22

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 1

**Anforderungen:** A3

## Abnahmekriterien

- [x] Die Übergabe ist nur mit Tickets und ohne offene Frage möglich, im Gespräch und am Pull Request nach derselben Regel.
  - Prüfung: standard · Unit-Test der Regel · studio
  - Beleg: test · tests/unit/shared/pull-request-handover.test.ts („braucht einen offenen Entwurf mit Tickets und ohne offene Frage“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Handover.test.ts („nennt offene Fragen statt der Übergabe, auch wenn der Pull Request sie noch nicht kennt“) · c932bac28
- [x] Danach steht der Pull Request im Backlog unter „Wartet auf Autopilot“ und die Idee nicht mehr unter „Im Gespräch“.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Handover.test.ts („steht danach im Backlog unter „Wartet auf Autopilot““, „steht übergeben nicht mehr unter „Im Gespräch“, sondern bei den Sessions“) · c932bac28
- [x] „Zurücknehmen“ entfernt das Label; hat inzwischen ein Rechner angefangen, ändert es nichts und sagt das.
  - Prüfung: critical · Test am Hauptprozess · manual
  - Beleg: test · tests/unit/main/adapters/github-cli/handover.test.ts („entfernt das Label; doppelt schadet nicht“, „stellt das Label wieder her, wenn ein Rechner im selben Augenblick beansprucht“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Handover.test.ts („sagt beim Zurücknehmen, wenn schon ein Rechner angefangen hat“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut. Die Regel steht einmal in `src/shared/pull-request-handover.ts`. Der Rechner prüft sie vor dem Setzen am frischen Stand auf GitHub; Pull Requests aus einem Fork gehen nie.
- Ob ein Rechner angefangen hat, sagt neben den Labels sein Anspruch `refs/minimap/claims/pr-<Nummer>` (Ticket 24). „Zurücknehmen“ entfernt erst das Label und sieht dann nach dem Anspruch. Kam der gerade dazu, setzt es das Label wieder und sagt es.
- Übergeben steht die Idee bei den Sessions statt unter „Im Gespräch“.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Nichts davon lief gegen echtes GitHub; die Tests stellen es nach.
- Übergeben geht erst, wenn hier niemand mehr arbeitet und alles gepusht ist; vorher führt Minimap den Entwurf ein letztes Mal nach.
