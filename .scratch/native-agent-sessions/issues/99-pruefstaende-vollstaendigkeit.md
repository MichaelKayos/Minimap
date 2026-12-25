---
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 99: Fehlende oder gekürzte Diff-Belege erklären

**What to build:** Zeige je Zug, welche Änderungen geprüft, gekürzt, verworfen oder wegen fehlender Belege nicht zuordenbar sind.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Unterscheide abgelaufene Prüfstände, nicht beobachtete Shell-Änderungen und die Grenzen von 64 Dateien und 64.000 Zeichen.
- [ ] Ein fehlgeschlagener Schreibvorgang darf keinen dauerhaft gesicherten Stand vortäuschen. Der erneute Versuch übernimmt nur die ursprünglichen Belege.
- [ ] Ein Neustarttest mit mehreren Änderungen derselben Datei schließt falsche Zuordnungen und Ersatz durch die heutige Arbeitskopie aus.

## Comments
