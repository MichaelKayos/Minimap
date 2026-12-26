---
stage: verify
---

# 21: Eine Frage nach der anderen, mit wachsendem Entwurf

**What to build:** Der Agent stellt im Gespräch je eine Frage mit Empfehlung. Die Antwort ist eine Auswahl, eigener Text oder beides; daneben wächst der Entwurf mit Ergebnis, Entscheidungen, offenen Fragen und Tickets.

**Type:** task

**Blocked by:** 20

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 4, 6, 10

**Anforderungen:** A2

## Abnahmekriterien

- [x] Eine Frage zeigt ihre Antworten, die Empfehlung ist benannt, aber nicht vorausgewählt; ohne Auswahl und Text ist „Antworten“ gesperrt.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („stellt eine Frage mit benannter, nicht gewählter Empfehlung; ohne Antwort geht nichts ab“) · c932bac28
- [x] Auswahl und Text kommen zusammen beim Agenten an, bei Claude und bei Codex.
  - Prüfung: critical · Test der Anbieteradapter · manual
  - Beleg: test · tests/unit/main/adapters/codex/questions.test.ts („zeigt Antworten zur Wahl und schickt Auswahl und Text zusammen zurück“) · c932bac28
  - Beleg: test · tests/unit/main/adapters/claude-native/decisions.platform.test.ts („zeigt die Fragen einzeln und sendet alle Antworten gemeinsam unter der ursprünglichen Kennung“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („schickt Auswahl und eigenen Text zusammen und leert das Feld“) · c932bac28
- [x] Jede neue Frage steht nach dem Laden ganz oder mit ihrem Anfang im Bild und wird vorgelesen.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („holt eine neue Frage ins Bild, auch wenn man weiter oben liest“, „stellt eine Frage mit benannter, nicht gewählter Empfehlung; ohne Antwort geht nichts ab“) · c932bac28
- [x] Der Entwurf wird aus Plan und Tickets im Worktree gelesen, nummeriert die Entscheidungen und lässt leere Abschnitte weg.
  - Prüfung: standard · Unit-Test des Lesens, auch mit ungültigen Dateien · studio
  - Beleg: test · tests/unit/shared/remote/draft.test.ts („liest Ergebnis, Entscheidungen, offene Fragen und Tickets“, „ist ohne Plan oder mit fremdem Inhalt leer und begrenzt, was hinausgeht“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („zeigt daneben den Entwurf ohne leere Abschnitte“) · c932bac28
- [x] Ohne offene Frage und mit Tickets steht „Entwurf vollständig“ da.
  - Prüfung: standard · Unit-Test · studio
  - Beleg: test · tests/unit/shared/remote/draft.test.ts („ist vollständig, sobald nichts mehr offen ist und Tickets da sind“) · c932bac28
  - Beleg: test · tests/unit/renderer/src/phone/Idea.test.ts („sagt „Entwurf vollständig“, wenn nichts mehr offen ist, und führt dorthin“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut. Bei Codex zeigt Minimap Fragen mit Auswahl, sobald Codex sie stellt (`item/tool/requestUserInput`). In seiner Vorgabe tut es das nur im Planmodus; sonst steht die Frage im Text, die Antwort ist die nächste Nachricht, und die Liste nennt die erste offene Frage aus dem Entwurf. Die Einstellung von Codex ändert Minimap nicht.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Fragen von Codex (`requestUserInput`) sind nur nachgestellt geprüft.
